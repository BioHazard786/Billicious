import { and, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  expense,
  group,
  member,
  recurring,
  type ExpenseRow,
  type GroupRow,
  type MemberRow,
  type RecurringRow,
} from "@/db/schema";
import { addDays, today } from "@/lib/dates";
import { balancesOf, type Amounts } from "@/lib/money/split";
import type { MoneyData, Op, OpsRequest } from "@/lib/ops";

import { ApiError, type SessionUser } from "./http";
import { pingUsers } from "./hub";
import { lockGroup, runBatch, withRetry, type Statement } from "./lock";

export const MAX_MEMBERS = 50;

export const newInviteToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
    .replaceAll("+", "-")
    .replaceAll("/", "_");

const total = (amounts: Amounts) => Object.values(amounts).reduce((all, part) => all + part, 0);

const people = (data: Pick<MoneyData, "items" | "owed" | "paid" | "weights">) => [
  ...Object.keys(data.paid),
  ...Object.keys(data.owed),
  ...Object.keys(data.weights ?? {}),
  ...(data.items ?? []).flatMap((item) => item.members),
];

interface Change {
  key: string;
  now: number;
  seq: number;
  user: SessionUser;
}

/** Everything one request may read or write, changed in memory as its operations are checked. */
interface State {
  expenses: Map<string, ExpenseRow>;
  group: GroupRow;
  members: Map<string, MemberRow>;
  rules: Map<string, RecurringRow>;
}

const checkMoney = (state: State, data: MoneyData, before?: MoneyData) => {
  if (total(data.paid) !== data.amount || total(data.owed) !== data.amount) {
    throw new ApiError("invalid", "The split does not add up to the total");
  }
  if (data.currency === state.group.currency && data.groupAmount !== data.amount) {
    throw new ApiError("invalid", "groupAmount must match amount in the group's own currency");
  }
  // Someone who left stays editable on the old expenses they were part of.
  const alreadyIn = new Set(before && people(before));
  for (const id of people(data)) {
    const person = state.members.get(id);
    if (!person || (person.leftAt && !alreadyIn.has(id))) {
      throw new ApiError("invalid", "Someone in the split is not in the group");
    }
  }
};

/** Stops an edit made on an older version from silently replacing someone else's. */
const checkBase = (row: { lastOpId: string }, base: string | null) => {
  if (row.lastOpId !== base) throw new ApiError("conflict");
};

const history = (change: Change, before?: ExpenseRow | RecurringRow) => ({
  createdAt: before?.createdAt ?? change.now,
  createdBy: before?.createdBy ?? change.user.id,
  deletedAt: null,
  lastOpId: change.key,
  updatedAt: change.now,
  updatedBy: change.user.id,
});

const removeMember = async (state: State, id: string, change: Change): Promise<Statement[]> => {
  const person = state.members.get(id);
  if (!person) throw new ApiError("not_found");
  if (person.leftAt) return [];
  const isOwner = state.group.ownerId === change.user.id;
  if (person.userId && person.userId !== change.user.id && !isOwner) {
    throw new ApiError("not_allowed", "Only the owner can remove someone who has joined");
  }

  const involves = (table: typeof expense | typeof recurring) =>
    and(
      eq(table.groupId, state.group.id),
      isNull(table.deletedAt),
      sql`instr(${table.paid} || ${table.owed}, ${id}) > 0`,
    );
  const [moves, [rule]] = await db.batch([
    db
      .select({
        amount: expense.amount,
        groupAmount: expense.groupAmount,
        owed: expense.owed,
        paid: expense.paid,
      })
      .from(expense)
      .where(involves(expense)),
    db.select({ id: recurring.id }).from(recurring).where(involves(recurring)).limit(1),
  ]);
  if (balancesOf(moves)[id]) throw new ApiError("not_settled");
  if (rule) throw new ApiError("in_recurring");

  person.leftAt = change.now;
  const statements: Statement[] = [
    db.update(member).set({ leftAt: change.now }).where(eq(member.id, id)),
  ];
  if (person.userId === state.group.ownerId) {
    const heir = [...state.members.values()].find((other) => other.userId && !other.leftAt);
    if (!heir?.userId) {
      throw new ApiError("not_allowed", "Nobody else has joined, so delete the group instead");
    }
    statements.push(
      db.update(group).set({ ownerId: heir.userId }).where(eq(group.id, state.group.id)),
    );
  }
  return statements;
};

const plan = async (state: State, op: Op, change: Change): Promise<Statement[]> => {
  const { key, now, user } = change;
  const groupId = state.group.id;
  const ownerOnly = () => {
    if (state.group.ownerId !== user.id) throw new ApiError("not_allowed");
  };

  switch (op.type) {
    case "group.create":
      // Already created by an earlier try of this request.
      return [];
    case "group.update":
      return [
        db
          .update(group)
          .set({ name: op.name ?? state.group.name, simplify: op.simplify ?? state.group.simplify })
          .where(eq(group.id, groupId)),
      ];
    case "group.delete":
      ownerOnly();
      return [db.update(group).set({ deletedAt: now }).where(eq(group.id, groupId))];
    case "group.resetInvite":
      ownerOnly();
      return [db.update(group).set({ inviteToken: newInviteToken() }).where(eq(group.id, groupId))];
    case "member.add": {
      if (state.members.has(op.id)) return [];
      const active = [...state.members.values()].filter((person) => !person.leftAt).length;
      if (active >= (state.group.direct ? 2 : MAX_MEMBERS)) {
        throw new ApiError("invalid", "This group is full");
      }
      const row = { groupId, id: op.id, leftAt: null, name: op.name, userId: null };
      state.members.set(op.id, row);
      return [db.insert(member).values(row)];
    }
    case "member.update": {
      const person = state.members.get(op.id);
      if (!person) throw new ApiError("not_found");
      // People who have joined go by the name on their own account.
      if (person.userId) throw new ApiError("not_allowed");
      return [db.update(member).set({ name: op.name }).where(eq(member.id, op.id))];
    }
    case "member.remove":
      return removeMember(state, op.id, change);
    case "expense.put": {
      const before = state.expenses.get(op.id);
      // Saved by an earlier try, or by an earlier import of the same file.
      if (before?.lastOpId === key || (before && op.base === null)) return [];
      if (!before && op.base !== null) throw new ApiError("not_found");
      if (before) checkBase(before, op.base);
      checkMoney(state, op.data, before);
      const row = {
        ...op.data,
        ...history(change, before),
        groupId,
        id: op.id,
        seq: change.seq,
      };
      state.expenses.set(op.id, row);
      return [
        before
          ? db.update(expense).set(row).where(eq(expense.id, op.id))
          : db.insert(expense).values(row),
      ];
    }
    case "recurring.put": {
      const before = state.rules.get(op.id);
      if (before?.lastOpId === key || (before && op.base === null)) return [];
      if (!before && op.base !== null) throw new ApiError("not_found");
      if (before) checkBase(before, op.base);
      checkMoney(state, op.data);
      // Long enough for a phone that was offline, short enough not to flood the group.
      if (op.data.nextDate < addDays(today(), -62)) {
        throw new ApiError("invalid", "The next date is too far in the past");
      }
      const row = { ...op.data, ...history(change, before), groupId, id: op.id };
      state.rules.set(op.id, row);
      return [
        before
          ? db.update(recurring).set(row).where(eq(recurring.id, op.id))
          : db.insert(recurring).values(row),
      ];
    }
    case "expense.delete":
    case "recurring.delete": {
      const isExpense = op.type === "expense.delete";
      const row = (isExpense ? state.expenses : state.rules).get(op.id);
      if (!row || row.deletedAt || row.lastOpId === key) return [];
      checkBase(row, op.base);
      const changed = {
        deletedAt: now,
        lastOpId: key,
        updatedAt: now,
        updatedBy: user.id,
      };
      Object.assign(row, changed);
      return [
        isExpense
          ? db
              .update(expense)
              .set({ ...changed, seq: change.seq })
              .where(eq(expense.id, op.id))
          : db.update(recurring).set(changed).where(eq(recurring.id, op.id)),
      ];
    }
  }
};

const load = async (groupId: string, ops: Op[]) => {
  const idsOf = (type: string) =>
    JSON.stringify(ops.flatMap((op) => (op.type.startsWith(type) && "id" in op ? [op.id] : [])));
  const [groups, members, expenses, rules] = await db.batch([
    db.select().from(group).where(eq(group.id, groupId)),
    db.select().from(member).where(eq(member.groupId, groupId)),
    db
      .select()
      .from(expense)
      .where(sql`${expense.id} IN (SELECT value FROM json_each(${idsOf("expense.")}))`),
    db
      .select()
      .from(recurring)
      .where(sql`${recurring.id} IN (SELECT value FROM json_each(${idsOf("recurring.")}))`),
  ]);
  if ([...expenses, ...rules].some((row) => row.groupId !== groupId)) {
    throw new ApiError("not_found");
  }
  return { expenses, group: groups[0], members, rules };
};

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

const newGroup = (groupId: string, op: Op | undefined, { now, user }: Change) => {
  if (op?.type !== "group.create") throw new ApiError("not_found");
  const row: GroupRow = {
    createdAt: now,
    currency: op.currency,
    deletedAt: null,
    direct: op.direct,
    id: groupId,
    inviteToken: newInviteToken(),
    name: op.name,
    ownerId: user.id,
    seq: 0,
    simplify: true,
  };
  const creator: MemberRow = {
    groupId,
    id: op.memberId,
    leftAt: null,
    name: user.name,
    userId: user.id,
  };
  return {
    creator,
    row,
    statements: [db.insert(group).values(row), db.insert(member).values(creator)] as Statement[],
  };
};

/** Checks every operation, then writes all of them or none. */
export const applyOps = async ({ groupId, key, ops }: OpsRequest, user: SessionUser) => {
  const userIds = await withRetry(async () => {
    const loaded = await load(groupId, ops);
    const change = { key, now: Date.now(), seq: (loaded.group?.seq ?? 0) + 1, user };
    const created = loaded.group ? undefined : newGroup(groupId, ops[0], change);
    const row = loaded.group ?? created?.row;
    const members = byId(created ? [created.creator] : loaded.members);
    const active = [...members.values()].filter((person) => !person.leftAt);
    // The same answer whether the group is missing, deleted or someone else's.
    if (!row || row.deletedAt || !active.some((person) => person.userId === user.id)) {
      throw new ApiError("not_found");
    }

    const state: State = {
      expenses: byId(loaded.expenses),
      group: row,
      members,
      rules: byId(loaded.rules),
    };
    const statements: Statement[] = [];
    for (const op of ops) statements.push(...(await plan(state, op, change)));
    if (created || statements.length > 0) {
      const [first, ...rest] = [
        ...(created?.statements ?? []),
        lockGroup(groupId, row.seq),
        ...statements,
      ];
      if (first) await runBatch(first, ...rest);
    }
    return active.map((person) => person.userId);
  });
  pingUsers(userIds);
  return { ok: true };
};
