import { and, eq, isNull, ne, sql } from "drizzle-orm";

import { db } from "@/db";
import { expense } from "@/db/schema";

const month = sql<string>`substr(${expense.date}, 1, 7)`;

/** The same as `spentByMonth`, for a whole group. Last in a batch, it sees what the batch wrote. */
export const readSpending = (groupId: string) =>
  db
    .select({
      month: month.as("month"),
      spent:
        sql<number>`sum(CASE ${expense.kind} WHEN 'refund' THEN -${expense.groupAmount} ELSE ${expense.groupAmount} END)`.as(
          "spent",
        ),
    })
    .from(expense)
    .where(
      and(eq(expense.groupId, groupId), isNull(expense.deletedAt), ne(expense.kind, "payment")),
    )
    .groupBy(month);

export const byMonth = (rows: Awaited<ReturnType<typeof readSpending>>) =>
  Object.fromEntries(rows.map((row) => [row.month, row.spent]));
