import { and, asc, eq, getTableColumns, gt, isNull, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { expense, group, member, recurring } from "@/db/schema";

const PAGE = 500;

/**
 * Every group and member the person can see, and the expenses newer than what their device has.
 * Groups missing from the answer are ones they left or that were deleted.
 */
export const pull = async (userId: string, cursors: Record<string, number>) => {
  const mine = db
    .select({ id: group.id })
    .from(member)
    .innerJoin(group, eq(group.id, member.groupId))
    .where(and(eq(member.userId, userId), isNull(member.leftAt), isNull(group.deletedAt)));
  const known = JSON.stringify(cursors);
  const newer = (table: typeof expense | typeof recurring) => {
    const cursor = sql<number>`coalesce(json_extract(${known}, '$."' || ${group.id} || '"'), 0)`;
    // A new device has no use for what was already deleted.
    return and(gt(table.seq, cursor), or(isNull(table.deletedAt), gt(cursor, 0)));
  };

  const [groups, members, rows, rules] = await db.batch([
    db
      .select()
      .from(group)
      .where(sql`${group.id} IN ${mine}`),
    db
      .select({
        ...getTableColumns(member),
        image: user.image,
        name: sql<string>`coalesce(${user.name}, ${member.name})`,
      })
      .from(member)
      .leftJoin(user, eq(user.id, member.userId))
      .where(sql`${member.groupId} IN ${mine}`),
    db
      .select(getTableColumns(expense))
      .from(group)
      .innerJoin(expense, eq(expense.groupId, group.id))
      .where(and(sql`${group.id} IN ${mine}`, newer(expense)))
      .orderBy(asc(expense.groupId), asc(expense.seq))
      .limit(PAGE + 1),
    db
      .select(getTableColumns(recurring))
      .from(group)
      .innerJoin(recurring, eq(recurring.groupId, group.id))
      .where(and(sql`${group.id} IN ${mine}`, newer(recurring))),
  ]);

  const more = rows.length > PAGE;
  const last = rows.at(-1);
  // One change can write several expenses under one seq. Never send only some of them.
  const expenses = more
    ? rows.filter((row) => row.groupId !== last?.groupId || row.seq !== last?.seq)
    : rows;
  const next: Record<string, number> = {};
  for (const { id, seq } of groups) {
    const before = cursors[id] ?? 0;
    if (!more || !last || id < last.groupId) next[id] = seq;
    else if (id > last.groupId) next[id] = before;
    else next[id] = expenses.findLast((row) => row.groupId === id)?.seq ?? before;
  }
  return { cursors: next, expenses, groups, members, more, recurring: rules };
};

export type SyncResponse = Awaited<ReturnType<typeof pull>>;
