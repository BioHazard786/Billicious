import { and, asc, desc, eq, isNotNull, isNull } from "drizzle-orm";

import { db } from "@/db";
import { expense, group, member, revision, type Version } from "@/db/schema";

import { ApiError } from "@/api/http";

const MAX_DELETED = 50;

const isIn = (userId: string) =>
  and(eq(member.userId, userId), isNull(member.leftAt), isNull(group.deletedAt));

/** Every version of an expense, the oldest first and the current one last. */
export const historyOf = async (id: string, userId: string) => {
  const [[found], [current], before] = await db.batch([
    db
      .select({ id: group.id })
      .from(expense)
      .innerJoin(group, eq(group.id, expense.groupId))
      .innerJoin(member, eq(member.groupId, group.id))
      .where(and(eq(expense.id, id), isIn(userId))),
    db.select().from(expense).where(eq(expense.id, id)),
    db.select().from(revision).where(eq(revision.expenseId, id)).orderBy(asc(revision.seq)),
  ]);
  if (!found || !current) throw new ApiError("not_found");
  const { comments: _, photo: __, ...latest } = current;
  const versions: Version[] = [...before.map(({ data }) => data), latest];
  return { versions };
};

export type History = Awaited<ReturnType<typeof historyOf>>;

/** What was deleted in a group, the latest first. Devices don't keep these. */
export const deletedIn = async (groupId: string, userId: string) => {
  const [[found], rows] = await db.batch([
    db
      .select({ id: group.id })
      .from(member)
      .innerJoin(group, eq(group.id, member.groupId))
      .where(and(eq(group.id, groupId), isIn(userId))),
    db
      .select()
      .from(expense)
      .where(and(eq(expense.groupId, groupId), isNotNull(expense.deletedAt)))
      .orderBy(desc(expense.deletedAt))
      .limit(MAX_DELETED),
  ]);
  if (!found) throw new ApiError("not_found");
  return { expenses: rows };
};

export type Deleted = Awaited<ReturnType<typeof deletedIn>>;
