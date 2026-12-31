import { and, asc, eq, getTableColumns, gt, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { expense, group, member, recurring } from "@/db/schema";

import { isOpenInvite, pictureOf } from "@/api/people";

const PAGE = 500;
const inviter = alias(user, "inviter");

/**
 * Every group, member and repeating rule the person can see, which are few, and only the expenses
 * newer than what their device has.
 * Groups missing from the answer are ones they left or that were deleted.
 */
export const pull = async (userId: string, cursors: Record<string, number>) => {
  const mine = db
    .select({ id: group.id })
    .from(member)
    .innerJoin(group, eq(group.id, member.groupId))
    .where(and(eq(member.userId, userId), isNull(member.leftAt), isNull(group.deletedAt)));
  const known = JSON.stringify(cursors);
  const cursor = sql<number>`coalesce(json_extract(${known}, '$."' || ${group.id} || '"'), 0)`;

  const [groups, members, rows, rules, invites, [me]] = await db.batch([
    db
      .select()
      .from(group)
      .where(sql`${group.id} IN ${mine}`),
    db
      .select({
        ...getTableColumns(member),
        image: pictureOf(user),
        // Nobody else's business.
        muted: sql`${member.muted} AND ${member.userId} IS ${userId}`.mapWith(Boolean),
        name: sql<string>`coalesce(${user.name}, ${member.name})`,
        // Only while they are in the group with you.
        upiId: sql<string | null>`CASE WHEN ${member.leftAt} IS NULL THEN ${user.upiId} END`,
      })
      .from(member)
      .leftJoin(user, eq(user.id, member.userId))
      .where(sql`${member.groupId} IN ${mine}`),
    db
      .select(getTableColumns(expense))
      .from(group)
      .innerJoin(expense, eq(expense.groupId, group.id))
      .where(
        and(
          sql`${group.id} IN ${mine}`,
          gt(expense.seq, cursor),
          // A new device has no use for what was already deleted.
          or(isNull(expense.deletedAt), gt(cursor, 0)),
        ),
      )
      .orderBy(asc(expense.groupId), asc(expense.seq))
      .limit(PAGE + 1),
    db
      .select()
      .from(recurring)
      .where(and(sql`${recurring.groupId} IN ${mine}`, isNull(recurring.deletedAt))),
    // All that someone sees of a group before they say yes. The aliases matter: D1 names the
    // columns of a batch, and two called "id" would become one.
    db
      .select({
        direct: group.direct,
        groupId: sql<string>`${group.id}`.as("group_id"),
        /** The place that is kept for them. */
        id: member.id,
        image: pictureOf(inviter),
        invitedBy: sql<string>`${inviter.name}`.as("invited_by_name"),
        name: group.name,
        people: sql<number>`(SELECT count(*) FROM ${member} AS "present"
          WHERE "present"."group_id" = ${group.id} AND "present"."left_at" IS NULL
          AND "present"."user_id" IS NOT NULL)`,
      })
      .from(member)
      .innerJoin(group, eq(group.id, member.groupId))
      .innerJoin(inviter, eq(inviter.id, member.invitedBy))
      .where(and(eq(member.invitedUserId, userId), isOpenInvite, isNull(group.deletedAt))),
    db
      .select({
        id: user.id,
        image: pictureOf(user),
        name: user.name,
        upiId: user.upiId,
        username: user.username,
      })
      .from(user)
      .where(eq(user.id, userId)),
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
  return { cursors: next, expenses, groups, invites, me, members, more, recurring: rules };
};

export type SyncResponse = Awaited<ReturnType<typeof pull>>;
