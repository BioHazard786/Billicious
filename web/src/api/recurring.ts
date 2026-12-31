import { and, asc, eq, inArray, isNull, lte } from "drizzle-orm";

import { db } from "@/db";
import { expense, group, member, recurring } from "@/db/schema";
import { budgetNews, spentByMonth } from "@/lib/budget";
import { nextOccurrence, today } from "@/lib/dates";

import { byMonth, readSpending } from "@/api/budget";
import { tellUsers } from "@/api/hub";
import { lockGroup, runBatch, withRetry } from "@/api/lock";
import { noticesOf } from "@/api/notices";

/** Each rule takes up to five of the 50 queries a free Worker may make per run. */
const RULES_PER_RUN = 9;

const addOne = (ruleId: string, day: string) =>
  withRetry(async () => {
    const [found] = await db
      .select({ group, rule: recurring })
      .from(recurring)
      .innerJoin(group, eq(group.id, recurring.groupId))
      .where(and(eq(recurring.id, ruleId), isNull(recurring.deletedAt), isNull(group.deletedAt)));
    if (!found || found.rule.nextDate > day) return null;
    const { frequency, id, nextDate, startDate, ...template } = found.rule;
    const seq = found.group.seq + 1;
    const now = Date.now();
    const row = {
      ...template,
      comments: [],
      photo: null,
      createdAt: now,
      date: nextDate,
      // The id is the rule and the date, so running twice cannot add it twice.
      id: `${id}:${nextDate}`,
      lastOpId: `${id}:${nextDate}`,
      seq,
      updatedAt: now,
    };
    const answers = await runBatch(
      lockGroup(found.group.id, found.group.seq),
      db.insert(expense).values(row).onConflictDoNothing(),
      db
        .update(recurring)
        .set({ nextDate: nextOccurrence(startDate, frequency, nextDate) })
        .where(eq(recurring.id, id)),
      readSpending(found.group.id),
    );
    const spending = byMonth(answers.at(-1) as Awaited<ReturnType<typeof readSpending>>);
    const after = spentByMonth([row]);
    const budget = budgetNews(found.group, { after, before: {}, now: spending }, day.slice(0, 7));
    return { budget, group: found.group, row };
  });

/** Adds every repeating expense that is due, one date per rule each run. */
export const addDueExpenses = async () => {
  const day = today();
  const due = await db
    .select({ id: recurring.id })
    .from(recurring)
    .innerJoin(group, eq(group.id, recurring.groupId))
    .where(and(lte(recurring.nextDate, day), isNull(recurring.deletedAt), isNull(group.deletedAt)))
    .orderBy(asc(recurring.nextDate))
    .limit(RULES_PER_RUN);
  const added: NonNullable<Awaited<ReturnType<typeof addOne>>>[] = [];
  for (const { id } of due) {
    try {
      const one = await addOne(id, day);
      if (one) added.push(one);
    } catch (error) {
      // One broken rule must not hold up everyone else's.
      console.error("Repeating expense failed", id, error);
    }
  }
  if (added.length === 0) return;
  const byGroup = Map.groupBy(added, (one) => one.group.id);
  const people = await db
    .select()
    .from(member)
    .where(and(isNull(member.leftAt), inArray(member.groupId, [...byGroup.keys()])));
  for (const [groupId, ones] of byGroup) {
    const members = people.filter((person) => person.groupId === groupId);
    const news = ones.map(({ row }) => ({ row, what: "added" as const }));
    const budget = ones.findLast((one) => one.budget)?.budget;
    const notices =
      ones[0] && noticesOf({ actor: null, budget, group: ones[0].group, members, news });
    tellUsers(
      members.map((person) => person.userId),
      notices,
    );
  }
};
