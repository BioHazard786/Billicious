import { and, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { expense, group, member } from "@/db/schema";
import { balancesOf, debtsOf } from "@/lib/money/split";

import { ApiError } from "@/api/http";

/** The ids of the groups this person is in now. */
export const groupsOf = (userId: string) =>
  db
    .select({ id: group.id })
    .from(member)
    .innerJoin(group, eq(group.id, member.groupId))
    .where(and(eq(member.userId, userId), isNull(member.leftAt), isNull(group.deletedAt)));

const mine = (userId: string, groupId?: string) =>
  and(
    sql`${group.id} IN ${groupsOf(userId)}`,
    groupId === undefined ? undefined : eq(group.id, groupId),
  );

/** This person's groups with everyone in them, or only the one that is asked for. */
const groupsAnd = (userId: string, groupId?: string) =>
  [
    db.select().from(group).where(mine(userId, groupId)),
    db
      .select({
        groupId: member.groupId,
        id: member.id,
        leftAt: member.leftAt,
        name: sql<string>`coalesce(${user.name}, ${member.name})`,
        userId: member.userId,
      })
      .from(member)
      .innerJoin(group, eq(group.id, member.groupId))
      .leftJoin(user, eq(user.id, member.userId))
      .where(mine(userId, groupId)),
  ] as const;

type Groups = Awaited<ReturnType<typeof groupsAnd>[0]>;
type People = Awaited<ReturnType<typeof groupsAnd>[1]>;

const join = (groups: Groups, people: People, userId: string) =>
  groups.flatMap((row) => {
    const members = new Map(
      people.filter(({ groupId }) => groupId === row.id).map((person) => [person.id, person]),
    );
    const me = [...members.values()].find((person) => person.userId === userId);
    return me ? [{ group: row, me, members }] : [];
  });

export type OneGroup = ReturnType<typeof join>[number];

export const loadGroups = async (userId: string) => {
  const [groups, people] = await db.batch(groupsAnd(userId));
  return join(groups, people, userId);
};

export const loadGroup = async (userId: string, groupId: string) => {
  const [groups, people] = await db.batch(groupsAnd(userId, groupId));
  const [found] = join(groups, people, userId);
  if (!found) throw new ApiError("not_found", "No group of theirs has that id");
  return found;
};

/** With balances. It reads only what those need, because a group can hold thousands of expenses. */
export const loadBalances = async (userId: string, groupId?: string) => {
  const [groups, people, moves] = await db.batch([
    ...groupsAnd(userId, groupId),
    db
      .select({
        amount: expense.amount,
        groupAmount: expense.groupAmount,
        groupId: expense.groupId,
        owed: expense.owed,
        paid: expense.paid,
      })
      .from(expense)
      .innerJoin(group, eq(group.id, expense.groupId))
      .where(and(mine(userId, groupId), isNull(expense.deletedAt))),
  ]);
  const movesBy = Map.groupBy(moves, (move) => move.groupId);
  return join(groups, people, userId).map((one) => {
    const own = movesBy.get(one.group.id) ?? [];
    const balances = balancesOf(own);
    return { ...one, balances, debts: debtsOf(one.group, balances, own) };
  });
};
