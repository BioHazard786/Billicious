import { and, desc, eq, gt, gte, isNull, like, lte, ne, or, sql } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { z } from "zod";

import { db } from "@/db";
import { expense } from "@/db/schema";
import {
  allMains,
  guessPlace,
  lookOf,
  subsOf,
  type OwnCategory,
  type Place,
} from "@/lib/categories";
import { crossRate, finishDraft, newDraft, paymentData, usualSplit } from "@/lib/draft";
import { currencyDigits } from "@/lib/money/format";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import { costOf, swapRefund, type Amounts } from "@/lib/money/split";
import { MAX_COMMENT, opsRequest, type ExpenseData, type Op } from "@/lib/ops";
import { groupTitle } from "@/lib/store/friends";

import { countUse } from "@/api/ai";
import { ApiError, type SessionUser } from "@/api/http";
import { applyOps } from "@/api/ops";
import { ratesFor } from "@/api/rates";
import { remind } from "@/api/remind";
import { groupsOf, loadBalances, loadGroup, loadGroups, type OneGroup } from "@/api/mcp/data";

/** An assistant that runs wild would send friends one notification after another. */
const ADDITIONS_PER_DAY = 100;
/** Assistants try again when an answer is slow, and that must not add an expense twice. */
const SAME_WITHIN_MS = 2 * 60 * 1000;
const PAGE = 50;

const day = z.iso.date();
const groupId = z.uuid().describe("The group's id, from list_groups.");
const personId = z
  .union([z.literal("me"), z.uuid()])
  .describe("A person's id from list_groups, or “me” for the user.");
const category = z
  .string()
  .max(80)
  .describe(
    `One of ${allMains()
      .map(({ key }) => key)
      .join(", ")}, or the name of one the group made, see list_groups.`,
  );
const subcategory = z
  .string()
  .max(80)
  .describe("A part of the category, by its name, such as “Swiggy” in food or “Rent” in bills.");

const isNamed =
  (name: string) =>
  ({ key, label }: { key: string; label: string }) =>
    key === name || label.toLowerCase() === name.trim().toLowerCase();

/** Turns names into the keys that are stored, or says what there is to choose from. */
const findPlace = (
  { category, subcategory }: { category?: string; subcategory?: string },
  own: OwnCategory[],
): Place | null => {
  if (!category) {
    if (subcategory) throw new ApiError("invalid", "A subcategory needs its category too");
    return null;
  }
  const mains = allMains(own);
  const main = mains.find(isNamed(category));
  if (!main) {
    const known = mains.map(({ label }) => label).join(", ");
    throw new ApiError("invalid", `There is no category “${category}”. Use one of: ${known}`);
  }
  if (!subcategory) return { category: main.key, sub: "" };
  const subs = subsOf(main.key, own);
  const sub = subs.find(isNamed(subcategory));
  if (!sub) {
    const known = subs.map(({ label }) => label).join(", ");
    throw new ApiError("invalid", `${main.label} has no “${subcategory}”. Use one of: ${known}`);
  }
  return { category: main.key, sub: sub.key };
};
const amount = z.string().max(30).describe("Digits with a point for decimals, such as 1234.50.");

/** Always with the currency, so that amounts in two currencies are never added up. */
const money = (units: number, currency: string) =>
  `${units < 0 ? "-" : ""}${unitsToText(Math.abs(units), currencyDigits(currency))} ${currency}`;

const link = (path: string) => `${env.BETTER_AUTH_URL}${path}`;
const expenseLink = (group: string, id: string) => link(`/groups/${group}/expenses/${id}`);

const readAmount = (text: string, currency: string) => {
  const units = parseUnits(text, currencyDigits(currency));
  if (!units) throw new ApiError("invalid", `“${text}” is not an amount in ${currency}`);
  return units;
};

/** Someone who is in the group now. Never a guess by name: two people can share one. */
const place = ({ me, members }: OneGroup, id: string) => {
  const found = id === "me" ? me : members.get(id);
  if (!found || found.leftAt !== null) {
    throw new ApiError("invalid", `Nobody in this group has the id ${id}. See list_groups.`);
  }
  return found.id;
};

const countAddition = async (user: SessionUser) => {
  const [use] = await countUse(`mcp:${user.id}`);
  if (!use || use.count > ADDITIONS_PER_DAY) {
    throw new ApiError(
      "limit",
      "That’s the limit for assistants today. Add it in the app instead.",
    );
  }
};

/** The same checks as a request from the app: its shape first, and the rest in `applyOps`. */
const save = async (user: SessionUser, group: string, ops: Op[]) => {
  const request = opsRequest.safeParse({ groupId: group, key: crypto.randomUUID(), ops });
  if (!request.success) throw new ApiError("invalid", z.prettifyError(request.error));
  await countAddition(user);
  await applyOps(request.data, user);
};

/** Adds it, unless the same one was added a moment ago. */
const addMoney = async (user: SessionUser, { group }: OneGroup, data: ExpenseData) => {
  const [same] = await db
    .select({ id: expense.id })
    .from(expense)
    .where(
      and(
        eq(expense.groupId, group.id),
        eq(expense.createdBy, user.id),
        gt(expense.createdAt, Date.now() - SAME_WITHIN_MS),
        isNull(expense.deletedAt),
        eq(expense.kind, data.kind),
        eq(expense.title, data.title),
        eq(expense.amount, data.amount),
        eq(expense.currency, data.currency),
        eq(expense.date, data.date),
        eq(expense.paid, data.paid),
        eq(expense.owed, data.owed),
      ),
    )
    .limit(1);
  if (same) {
    return {
      added: false,
      id: same.id,
      reason: "The same one was added less than two minutes ago. If there really were two, wait.",
      url: expenseLink(group.id, same.id),
    };
  }
  const id = crypto.randomUUID();
  await save(user, group.id, [{ base: null, data, id, type: "expense.put" }]);
  return { added: true, id, url: expenseLink(group.id, id) };
};

interface Tool<I extends z.ZodType> {
  description: string;
  input: I;
  name: string;
  run: (input: z.infer<I>, user: SessionUser) => Promise<unknown>;
  title: string;
  /** Whether it adds something others can see. */
  writes: boolean;
}

/** Lets each tool's `run` know its own input, and the list hold all of them. */
const tool = <I extends z.ZodType>(one: Tool<I>) => one as unknown as Tool<z.ZodType>;

export const TOOLS = [
  tool({
    description:
      "The user's groups and friends: who is in them, each person's balance and who should pay whom. Start here, because the other tools need these ids.",
    input: z.object({ groupId: groupId.optional().describe("Leave out for all of them.") }),
    name: "list_groups",
    run: async (input, user) => {
      const all = await loadBalances(user.id, input.groupId);
      return {
        groups: all.map((one) => {
          const { balances, debts, group, me, members } = one;
          const show = (units: number) => money(units, group.currency);
          const nameOf = (id: string) =>
            id === me.id ? "me" : (members.get(id)?.name ?? "Someone");
          return {
            currency: group.currency,
            id: group.id,
            kind: group.direct ? "tab with one friend" : "group",
            name: groupTitle(one),
            payments: debts.map((debt) => ({
              amount: show(debt.amount),
              from: nameOf(debt.from),
              to: nameOf(debt.to),
            })),
            people: [...members.values()]
              .filter((person) => person.leftAt === null)
              .map((person) => ({
                balance: show(balances[person.id] ?? 0),
                id: person.id,
                isMe: person.id === me.id,
                name: person.name,
              })),
            ownCategories: group.categories
              .filter(({ hidden }) => !hidden)
              .map(({ name, parent }) => ({
                name,
                partOf: parent
                  ? lookOf({ category: parent, sub: "" }, group.categories).label
                  : undefined,
              })),
            url: link(`/groups/${group.id}`),
          };
        }),
        note: "A balance above zero is owed to that person. One below zero is what they owe.",
      };
    },
    title: "List groups and balances",
    writes: false,
  }),

  tool({
    description: `Search expenses, refunds and payments, newest first, ${PAGE} at a time. In a refund, paidBy is who got the money.`,
    input: z.object({
      category: category.optional(),
      subcategory: subcategory
        .optional()
        .describe("Needs a category. Expenses from before subcategories have none."),
      from: day.optional().describe("The first day, as YYYY-MM-DD."),
      groupId: groupId.optional().describe("Leave out to search everywhere."),
      skip: z.int().min(0).default(0).describe("How many to pass over, for the next page."),
      text: z.string().max(100).optional().describe("Part of the title or the notes."),
      to: day.optional().describe("The last day, as YYYY-MM-DD."),
    }),
    name: "find_expenses",
    run: async (input, user) => {
      const pattern = `%${input.text?.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;
      const groups = await loadGroups(user.id);
      const own = groups
        .filter(({ group }) => !input.groupId || group.id === input.groupId)
        .flatMap(({ group }) => group.categories);
      const wanted = findPlace(input, own);
      const rows = await db
        .select()
        .from(expense)
        .where(
          and(
            sql`${expense.groupId} IN ${groupsOf(user.id)}`,
            isNull(expense.deletedAt),
            input.groupId ? eq(expense.groupId, input.groupId) : undefined,
            wanted ? eq(expense.category, wanted.category) : undefined,
            wanted?.sub ? eq(expense.sub, wanted.sub) : undefined,
            input.from ? gte(expense.date, input.from) : undefined,
            input.to ? lte(expense.date, input.to) : undefined,
            input.text
              ? or(
                  sql`${like(expense.title, pattern)} ESCAPE '\\'`,
                  sql`${like(expense.notes, pattern)} ESCAPE '\\'`,
                )
              : undefined,
          ),
        )
        .orderBy(desc(expense.date), desc(expense.createdAt), desc(expense.id))
        .limit(PAGE + 1)
        .offset(input.skip);
      const byId = new Map(groups.map((one) => [one.group.id, one]));
      return {
        expenses: rows.slice(0, PAGE).flatMap((row) => {
          const one = byId.get(row.groupId);
          if (!one) return [];
          const nameOf = (id: string) =>
            id === one.me.id ? "me" : (one.members.get(id)?.name ?? "Someone");
          const { owed, paid } = swapRefund(row);
          const look = lookOf(row, one.group.categories);
          const list = (amounts: Amounts) =>
            Object.entries(amounts)
              .filter(([, part]) => part > 0)
              .map(([id, part]) => ({ amount: money(part, row.currency), name: nameOf(id) }));
          return [
            {
              amount: money(row.amount, row.currency),
              category: look.main.label,
              comments: row.comments.map((comment) => ({
                by:
                  comment.userId === user.id
                    ? "me"
                    : ([...one.members.values()].find((person) => person.userId === comment.userId)
                        ?.name ?? "Someone"),
                text: comment.text,
              })),
              date: row.date,
              group: groupTitle(one),
              id: row.id,
              kind: row.kind,
              notes: row.notes || undefined,
              paidBy: list(paid),
              sharedBy: list(owed),
              subcategory: look.label === look.main.label ? undefined : look.label,
              title: row.title,
              url: expenseLink(row.groupId, row.id),
            },
          ];
        }),
        nextSkip: rows.length > PAGE ? input.skip + PAGE : undefined,
      };
    },
    title: "Find expenses",
    writes: false,
  }),

  tool({
    description:
      "How much was spent, by category and by month. Refunds are taken off, and payments between people don't count. Currencies are kept apart.",
    input: z.object({
      from: day.optional().describe("The first day, as YYYY-MM-DD."),
      groupId: groupId.optional().describe("Leave out for all groups together."),
      to: day.optional().describe("The last day, as YYYY-MM-DD."),
      whose: z
        .enum(["mine", "everyone"])
        .default("mine")
        .describe("The user's own share, or what whole groups spent."),
    }),
    name: "get_spending",
    run: async (input, user) => {
      const [groups, rows] = await Promise.all([
        loadGroups(user.id),
        db
          .select({
            amount: expense.amount,
            category: expense.category,
            groupAmount: expense.groupAmount,
            groupId: expense.groupId,
            kind: expense.kind,
            month: sql<string>`substr(${expense.date}, 1, 7)`,
            owed: expense.owed,
            paid: expense.paid,
          })
          .from(expense)
          .where(
            and(
              sql`${expense.groupId} IN ${groupsOf(user.id)}`,
              isNull(expense.deletedAt),
              ne(expense.kind, "payment"),
              input.groupId ? eq(expense.groupId, input.groupId) : undefined,
              input.from ? gte(expense.date, input.from) : undefined,
              input.to ? lte(expense.date, input.to) : undefined,
            ),
          ),
      ]);
      const byId = new Map(groups.map((one) => [one.group.id, one]));
      const costs = rows.flatMap((row) => {
        const one = byId.get(row.groupId);
        if (!one) return [];
        const cost = costOf(row, input.whose === "mine" ? one.me.id : null);
        const { label } = lookOf(row, one.group.categories).main;
        return cost ? [{ ...row, category: label, cost, currency: one.group.currency }] : [];
      });
      const sums = (part: typeof costs, currency: string, key: "category" | "month") =>
        Object.fromEntries(
          [...Map.groupBy(part, (row) => row[key])]
            .toSorted(([a], [b]) => (a < b ? -1 : 1))
            .map(([name, own]) => [
              name,
              money(
                own.reduce((all, row) => all + row.cost, 0),
                currency,
              ),
            ]),
        );
      return {
        spending: [...Map.groupBy(costs, (row) => row.currency)].map(([currency, part]) => ({
          byCategory: sums(part, currency, "category"),
          byMonth: sums(part, currency, "month"),
          currency,
          total: money(
            part.reduce((all, row) => all + row.cost, 0),
            currency,
          ),
        })),
        whose: input.whose,
      };
    },
    title: "Add up spending",
    writes: false,
  }),

  tool({
    description:
      "Add one shared expense. Everyone in it is told. It can only be changed or deleted in the app, so ask the user when the amount, the group or who shares it isn't clear.",
    input: z.object({
      amount,
      category: category.optional().describe("Guessed from the title when left out."),
      subcategory: subcategory.optional().describe("Needs a category."),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional()
        .describe("A three-letter code. The group's own currency when left out."),
      date: day.describe("The day it happened in the user's calendar, as YYYY-MM-DD."),
      groupId,
      notes: z.string().max(1000).default(""),
      paidBy: personId.default("me"),
      refund: z
        .boolean()
        .default(false)
        .describe("True when money came back. Then paidBy is who got it, and it lowers spending."),
      split: z
        .enum(["equal", "exact", "percent", "shares"])
        .optional()
        .describe(
          "Every way but equal needs a value for each person in sharedBy. Leave out both for the group's usual split, which is equal unless someone changed it.",
        ),
      sharedBy: z
        .array(
          z.object({
            person: personId,
            value: z
              .string()
              .max(30)
              .optional()
              .describe("Their amount, their percentage or their number of shares."),
          }),
        )
        .max(50)
        .optional()
        .describe("Everyone in the group when left out."),
      title: z.string().trim().min(1).max(120).describe("Short, such as “Dinner”."),
    }),
    name: "add_expense",
    run: async (input, user) => {
      const one = await loadGroup(user.id, input.groupId);
      const { group, me, members } = one;
      const currency = input.currency ?? group.currency;
      if (!Intl.supportedValuesOf("currency").includes(currency)) {
        throw new ApiError("invalid", `${currency} is not a currency`);
      }
      const people = input.sharedBy?.map(({ person, value }) => ({
        id: place(one, person),
        value,
      }));
      const split = input.split ?? "equal";
      if (split !== "equal" && !people?.every(({ value }) => value !== undefined)) {
        throw new ApiError("invalid", `Give each person in sharedBy a value for “${split}”`);
      }
      if (people && new Set(people.map(({ id }) => id)).size < people.length) {
        throw new ApiError("invalid", "Someone is in sharedBy twice");
      }
      const active = [...members.values()]
        .filter((person) => person.leftAt === null)
        .map(({ id }) => id);
      const usual =
        input.split || people || !group.defaultSplit
          ? null
          : usualSplit(group.defaultSplit, active);
      const values = Object.fromEntries((people ?? []).map(({ id, value }) => [id, value ?? ""]));
      const rate =
        currency === group.currency
          ? ""
          : crossRate((await ratesFor(input.date)).rates, currency, group.currency);
      if (rate === null) {
        throw new ApiError("unavailable", `No exchange rate from ${currency} to ${group.currency}`);
      }
      const { money: data, problem } = finishDraft(
        {
          ...newDraft({
            currency,
            date: input.date,
            members: people?.map(({ id }) => id) ?? active,
            payer: place(one, input.paidBy),
          }),
          amount: input.amount,
          ...(findPlace(input, group.categories) ?? guessPlace(input.title)),
          kind: input.refund ? "refund" : "expense",
          notes: input.notes,
          rate,
          splitMode: split,
          title: input.title,
          ...(split === "equal" ? usual : { [split]: values }),
        },
        group.currency,
      );
      if (!data) throw new ApiError("invalid", problem.message);
      const nameOf = (id: string) => (id === me.id ? "me" : (members.get(id)?.name ?? "Someone"));
      return {
        ...(await addMoney(user, one, { ...data, date: input.date })),
        amount: money(data.amount, currency),
        countedAs:
          currency === group.currency ? undefined : money(data.groupAmount, group.currency),
        group: groupTitle(one),
        sharedBy: Object.entries(swapRefund(data).owed).map(([id, part]) => ({
          amount: money(part, currency),
          name: nameOf(id),
        })),
      };
    },
    title: "Add an expense",
    writes: true,
  }),

  tool({
    description:
      "Record money that one person already gave another, in the group's currency. It moves no money by itself.",
    input: z.object({
      amount,
      date: day.describe("The day it was paid in the user's calendar, as YYYY-MM-DD."),
      from: personId,
      groupId,
      notes: z.string().max(1000).default(""),
      to: personId,
    }),
    name: "add_payment",
    run: async (input, user) => {
      const one = await loadGroup(user.id, input.groupId);
      const { currency } = one.group;
      const [from, to] = [place(one, input.from), place(one, input.to)];
      if (from === to) throw new ApiError("invalid", "Nobody can pay themselves");
      const units = readAmount(input.amount, currency);
      const { date, notes } = input;
      return {
        ...(await addMoney(
          user,
          one,
          paymentData({ amount: units, currency, date, from, notes, to }),
        )),
        amount: money(units, currency),
        group: groupTitle(one),
      };
    },
    title: "Record a payment",
    writes: true,
  }),

  tool({
    description: "Write a comment below an expense, in the user's name. Everyone in it is told.",
    input: z.object({
      expenseId: z.string().max(80).describe("The expense's id, from find_expenses."),
      text: z.string().trim().min(1).max(MAX_COMMENT),
    }),
    name: "add_comment",
    run: async ({ expenseId, text }, user) => {
      const [row] = await db
        .select({ comments: expense.comments, groupId: expense.groupId })
        .from(expense)
        .where(
          and(
            eq(expense.id, expenseId),
            isNull(expense.deletedAt),
            sql`${expense.groupId} IN ${groupsOf(user.id)}`,
          ),
        );
      if (!row) throw new ApiError("not_found", "No expense of theirs has that id");
      const last = row.comments.findLast((comment) => comment.userId === user.id);
      const isAgain = last?.text === text && last.at > Date.now() - SAME_WITHIN_MS;
      if (!isAgain) {
        await save(user, row.groupId, [
          { expenseId, id: crypto.randomUUID(), text, type: "comment.add" },
        ]);
      }
      return { added: !isAgain, url: expenseLink(row.groupId, expenseId) };
    },
    title: "Add a comment",
    writes: true,
  }),

  tool({
    description:
      "Send a notification to someone who owes the user money, asking them to settle up. Once a day for each person and group.",
    input: z.object({ groupId, person: z.uuid().describe("Their id, from list_groups.") }),
    name: "send_reminder",
    run: async (input, user) => {
      const [one] = await loadBalances(user.id, input.groupId);
      if (!one) throw new ApiError("not_found", "No group of theirs has that id");
      const to = place(one, input.person);
      if (!one.debts.some((debt) => debt.from === to && debt.to === one.me.id)) {
        throw new ApiError("invalid", "This person doesn’t owe the user anything here");
      }
      await countAddition(user);
      const { sent } = await remind(input.groupId, to, user);
      return sent
        ? { sent }
        : { reason: "They have notifications off. The user can write to them instead.", sent };
    },
    title: "Remind someone",
    writes: true,
  }),
];
