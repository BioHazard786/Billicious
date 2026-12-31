import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { expense, group, member } from "@/db/schema";
import { lookOf } from "@/lib/categories";
import { balancesOf, costOf, debtsOf, swapRefund } from "@/lib/money/split";
import { tonesOf } from "@/lib/tones";

import { ApiError } from "@/api/http";

const SHOWN = 500;

/**
 * A group for anyone who has its view-only link, so only what that page shows. People are numbers,
 * and there are no photos, notes, comments, usernames or UPI IDs.
 */
export const readView = async (token: string) => {
  const isIt = and(eq(group.viewToken, token), isNull(group.deletedAt));
  const [[found], members, rows] = await db.batch([
    db.select().from(group).where(isIt),
    db
      .select({
        id: member.id,
        leftAt: member.leftAt,
        name: sql<string>`coalesce(${user.name}, ${member.name})`.as("shown_name"),
      })
      .from(member)
      .innerJoin(group, eq(group.id, member.groupId))
      .leftJoin(user, eq(user.id, member.userId))
      .where(isIt),
    db
      .select({
        amount: expense.amount,
        category: expense.category,
        currency: expense.currency,
        date: expense.date,
        groupAmount: expense.groupAmount,
        kind: expense.kind,
        owed: expense.owed,
        paid: expense.paid,
        sub: expense.sub,
        title: expense.title,
      })
      .from(expense)
      .innerJoin(group, eq(group.id, expense.groupId))
      .where(and(isIt, isNull(expense.deletedAt)))
      .orderBy(desc(expense.date), desc(expense.createdAt)),
  ]);
  if (!found) throw new ApiError("not_found");

  const number = new Map(members.map(({ id }, at) => [id, at]));
  const those = (amounts: Record<string, number>) =>
    Object.keys(amounts).flatMap((id) => (amounts[id] ? (number.get(id) ?? []) : []));
  const balances = balancesOf(rows);
  return {
    currency: found.currency,
    debts: debtsOf(found, balances, rows).map(({ amount, from, to }) => ({
      amount,
      from: number.get(from) ?? -1,
      to: number.get(to) ?? -1,
    })),
    expenses: rows.slice(0, SHOWN).map((row) => {
      const { owed, paid } = swapRefund(row);
      const { amount, currency, date, kind, title } = row;
      const { color, icon, label } = lookOf(row, found.categories);
      return {
        amount,
        currency,
        date,
        kind,
        // Not its key: that of the group's own category is an ID.
        look: { color, icon, label },
        paidBy: those(paid),
        title,
        to: those(owed),
      };
    }),
    hidden: Math.max(0, rows.length - SHOWN),
    name: found.name,
    people: members.map(({ id, leftAt, name }) => ({
      balance: balances[id] ?? 0,
      hasLeft: leftAt !== null,
      name,
    })),
    spent: rows.reduce((all, row) => all + (row.kind === "payment" ? 0 : costOf(row, null)), 0),
    tone: tonesOf([found]).get(found.id) ?? "",
  };
};

export type View = Awaited<ReturnType<typeof readView>>;
