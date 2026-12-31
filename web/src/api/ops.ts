import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { user as person } from "@/db/auth-schema";
import {
  expense,
  group,
  member,
  recurring,
  revision,
  type DefaultSplit,
  type ExpenseRow,
  type GroupRow,
  type MemberRow,
  type RecurringRow,
} from "@/db/schema";
import { budgetNews, spentByMonth } from "@/lib/budget";
import { putOwn } from "@/lib/categories";
import { addDays, today } from "@/lib/dates";
import { balancesOf, type Amounts } from "@/lib/money/split";
import type { MoneyData, Op, OpsRequest } from "@/lib/ops";

import { byMonth, readSpending } from "@/api/budget";
import { ApiError, type SessionUser } from "@/api/http";
import { tellUsers } from "@/api/hub";
import { lockGroup, runBatch, withRetry, type Statement } from "@/api/lock";
import { noticesOf, type News } from "@/api/notices";
import { isOpenInvite } from "@/api/people";
import { forgetReceipts } from "@/api/photos";

export const MAX_MEMBERS = 50;
const MAX_COMMENTS = 100;
/** Unanswered ones by one person, so nobody can bother everyone. */
const MAX_OPEN_INVITES = 20;

export const NO_INVITE = { declinedAt: null, invitedBy: null, invitedUserId: null };

export const isInvited = (place: MemberRow, userId: string) =>
  place.invitedUserId === userId && place.declinedAt === null;

export const newInviteToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
    .replaceAll("+", "-")
    .replaceAll("/", "_");

const total = (amounts: Amounts) => Object.values(amounts).reduce((all, part) => all + part, 0);

/** An app that doesn't know subcategories leaves them out, and must not lose what others picked. */
const keepSub = (data: MoneyData, before?: ExpenseRow | RecurringRow) =>
  data.sub ?? (before?.category === data.category ? before.sub : null);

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
  /** Those asked to join in this request who do have an account. */
  invitees: Set<string>;
  members: Map<string, MemberRow>;
  /** What the others should hear about. */
  news: News[];
  /** How many invites this person has sent that wait for an answer. */
  openInvites: number;
  rules: Map<string, RecurringRow>;
  /** Files that no expense shows any more. */
  unusedPhotos: string[];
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

const checkSplit = (state: State, { mode, weights }: DefaultSplit) => {
  const all = total(weights);
  if (all === 0 || (mode === "percent" && all !== 10_000)) {
    throw new ApiError("invalid", "The split does not add up");
  }
  if (Object.keys(weights).some((id) => state.members.get(id)?.leftAt !== null)) {
    throw new ApiError("invalid", "Someone in the split is not in the group");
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

/** Keeps what an expense was, for its history. Call it before the row changes. */
const keepVersion = ({ comments: _, photo: __, ...data }: ExpenseRow) =>
  db.insert(revision).values({ data, expenseId: data.id, seq: data.seq });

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

  // A no is remembered, so that they aren't asked again.
  const gone = { leftAt: change.now, ...(person.declinedAt ? {} : NO_INVITE) };
  Object.assign(person, gone);
  const statements: Statement[] = [db.update(member).set(gone).where(eq(member.id, id))];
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

/** Asks `userId` to take a place. Someone who was here before gets their old one back instead. */
const invite = (
  state: State,
  place: MemberRow | undefined,
  userId: string,
  { user }: Change,
): Statement[] => {
  const members = [...state.members.values()];
  const former = members.find((member) => member.userId === userId);
  const target = former ?? place;
  const asked = members.filter((member) => member.invitedUserId === userId);
  if (asked.some((member) => member.declinedAt)) throw new ApiError("declined");
  if (target && asked.includes(target)) return [];
  if (asked.length > 0) throw new ApiError("invalid", "They are already invited");
  if (!target || !state.invitees.has(userId)) throw new ApiError("not_found");
  if (former && (!former.leftAt || place)) {
    throw new ApiError("invalid", "They already have a place in this group");
  }
  if (!former && (target.userId || target.leftAt)) {
    throw new ApiError("invalid", "This place is taken");
  }
  if (state.openInvites >= MAX_OPEN_INVITES) throw new ApiError("too_many_invites");
  state.openInvites += 1;
  const asking = { declinedAt: null, invitedBy: user.id, invitedUserId: userId };
  Object.assign(target, asking);
  state.news.push({ userId, what: "invited" });
  return [db.update(member).set(asking).where(eq(member.id, target.id))];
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
    case "group.update": {
      const { type: _, ...changed } = op;
      if (op.defaultSplit) checkSplit(state, op.defaultSplit);
      if (Object.keys(changed).length === 0) return [];
      Object.assign(state.group, changed);
      return [db.update(group).set(changed).where(eq(group.id, groupId))];
    }
    case "category.put":
    case "category.remove": {
      const { categories } = state.group;
      const [changed, problem] =
        op.type === "category.put"
          ? putOwn(categories, op)
          : [categories.map((one) => (one.id === op.id ? { ...one, hidden: true } : one)), null];
      if (problem) throw new ApiError("invalid", problem);
      state.group.categories = changed;
      return [db.update(group).set({ categories: changed }).where(eq(group.id, groupId))];
    }
    case "group.mute": {
      const mine = [...state.members.values()].find((person) => person.userId === user.id);
      if (!mine || mine.muted === op.muted) return [];
      mine.muted = op.muted;
      return [db.update(member).set({ muted: op.muted }).where(eq(member.id, mine.id))];
    }
    case "group.delete":
      ownerOnly();
      return [db.update(group).set({ deletedAt: now }).where(eq(group.id, groupId))];
    case "group.resetInvite":
      ownerOnly();
      return [db.update(group).set({ inviteToken: newInviteToken() }).where(eq(group.id, groupId))];
    case "group.view": {
      ownerOnly();
      if (state.group.direct) throw new ApiError("invalid", "Only for groups");
      if (op.on === (state.group.viewToken !== null)) return [];
      state.group.viewToken = op.on ? newInviteToken() : null;
      return [
        db.update(group).set({ viewToken: state.group.viewToken }).where(eq(group.id, groupId)),
      ];
    }
    case "member.add": {
      if (state.members.has(op.id)) return [];
      if (
        op.invite &&
        [...state.members.values()].some(
          (person) => person.userId === op.invite || person.invitedUserId === op.invite,
        )
      ) {
        return invite(state, undefined, op.invite, change);
      }
      const active = [...state.members.values()].filter((person) => !person.leftAt).length;
      if (active >= (state.group.direct ? 2 : MAX_MEMBERS)) {
        throw new ApiError("invalid", "This group is full");
      }
      const row = {
        ...NO_INVITE,
        groupId,
        id: op.id,
        leftAt: null,
        muted: false,
        name: op.name,
        userId: null,
      };
      state.members.set(op.id, row);
      // A copy, because inviting changes the row before the insert is sent.
      const insert = db.insert(member).values({ ...row });
      return op.invite ? [insert, ...invite(state, row, op.invite, change)] : [insert];
    }
    case "member.invite": {
      const place = state.members.get(op.id);
      if (!place) throw new ApiError("not_found");
      if (op.userId) return invite(state, place, op.userId, change);
      if (!place.invitedUserId || place.declinedAt) return [];
      Object.assign(place, NO_INVITE);
      return [db.update(member).set(NO_INVITE).where(eq(member.id, op.id))];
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
        comments: before?.comments ?? [],
        groupId,
        id: op.id,
        photo: before?.photo ?? null,
        seq: change.seq,
        sub: keepSub(op.data, before),
      };
      state.expenses.set(op.id, row);
      state.news.push({ row, what: before ? "changed" : "added" });
      return before
        ? [keepVersion(before), db.update(expense).set(row).where(eq(expense.id, op.id))]
        : [db.insert(expense).values(row)];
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
      const row = {
        ...op.data,
        ...history(change, before),
        groupId,
        id: op.id,
        sub: keepSub(op.data, before),
      };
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
      const old = isExpense ? state.expenses.get(op.id) : undefined;
      const row = old ?? state.rules.get(op.id);
      if (!row || row.deletedAt || row.lastOpId === key) return [];
      checkBase(row, op.base);
      const kept = old ? [keepVersion(old)] : [];
      const changed = {
        deletedAt: now,
        lastOpId: key,
        updatedAt: now,
        updatedBy: user.id,
      };
      Object.assign(row, changed);
      if (old) state.news.push({ row: old, what: "deleted" });
      return [
        ...kept,
        isExpense
          ? db
              .update(expense)
              .set({ ...changed, seq: change.seq })
              .where(eq(expense.id, op.id))
          : db.update(recurring).set(changed).where(eq(recurring.id, op.id)),
      ];
    }
    case "expense.restore": {
      const row = state.expenses.get(op.id);
      if (!row) throw new ApiError("not_found");
      if (!row.deletedAt || row.lastOpId === key) return [];
      checkBase(row, op.base);
      // They left with nothing open, and this would put them back in debt.
      if (people(row).some((id) => state.members.get(id)?.leftAt !== null)) {
        throw new ApiError("someone_left");
      }
      const kept = keepVersion(row);
      const changed = { ...history(change, row), seq: change.seq };
      Object.assign(row, changed);
      state.news.push({ row, what: "restored" });
      return [kept, db.update(expense).set(changed).where(eq(expense.id, op.id))];
    }
    case "expense.photo": {
      const row = state.expenses.get(op.id);
      if (!row || row.deletedAt) throw new ApiError("not_found");
      if (row.photo === op.photo) return [];
      if (row.photo) state.unusedPhotos.push(row.photo);
      row.photo = op.photo;
      return [
        db.update(expense).set({ photo: op.photo, seq: change.seq }).where(eq(expense.id, op.id)),
      ];
    }
    case "comment.add":
    case "comment.delete": {
      const row = state.expenses.get(op.expenseId);
      if (!row || row.deletedAt) throw new ApiError("not_found");
      const mine = row.comments.find((comment) => comment.id === op.id);
      if (op.type === "comment.add") {
        if (mine) return [];
        if (row.comments.length >= MAX_COMMENTS) throw new ApiError("invalid", "Too many comments");
        row.comments = [...row.comments, { at: now, id: op.id, text: op.text, userId: user.id }];
        state.news.push({ row, text: op.text, what: "commented" });
      } else {
        if (!mine) return [];
        if (mine.userId !== user.id) throw new ApiError("not_allowed");
        row.comments = row.comments.filter((comment) => comment !== mine);
      }
      return [
        db
          .update(expense)
          .set({ comments: row.comments, seq: change.seq })
          .where(eq(expense.id, row.id)),
      ];
    }
  }
};

const inviteeOf = (op: Op) =>
  op.type === "member.add" ? op.invite : op.type === "member.invite" ? op.userId : undefined;

const loadInvitees = async (ops: Op[], userId: string) => {
  const ids = ops.flatMap((op) => inviteeOf(op) ?? []);
  if (ids.length === 0) return { invitees: new Set<string>(), openInvites: 0 };
  const [found, [open]] = await db.batch([
    db.select({ id: person.id }).from(person).where(inArray(person.id, ids)),
    db
      .select({ count: count() })
      .from(member)
      .where(and(eq(member.invitedBy, userId), isOpenInvite)),
  ]);
  return { invitees: new Set(found.map(({ id }) => id)), openInvites: open?.count ?? 0 };
};

const load = async (groupId: string, ops: Op[]) => {
  const expenseIds = ops.flatMap((op) =>
    "expenseId" in op
      ? [op.expenseId]
      : op.type.startsWith("expense.") && "id" in op
        ? [op.id]
        : [],
  );
  const ruleIds = ops.flatMap((op) =>
    op.type.startsWith("recurring.") && "id" in op ? [op.id] : [],
  );
  const [groups, members, expenses, rules] = await db.batch([
    db.select().from(group).where(eq(group.id, groupId)),
    db.select().from(member).where(eq(member.groupId, groupId)),
    db
      .select()
      .from(expense)
      .where(sql`${expense.id} IN (SELECT value FROM json_each(${JSON.stringify(expenseIds)}))`),
    db
      .select()
      .from(recurring)
      .where(sql`${recurring.id} IN (SELECT value FROM json_each(${JSON.stringify(ruleIds)}))`),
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
    budget: null,
    categories: [],
    createdAt: now,
    currency: op.currency,
    defaultSplit: null,
    deletedAt: null,
    direct: op.direct,
    id: groupId,
    inviteToken: newInviteToken(),
    name: op.name,
    ownerId: user.id,
    seq: 0,
    simplify: true,
    viewToken: null,
  };
  const creator: MemberRow = {
    ...NO_INVITE,
    groupId,
    id: op.memberId,
    leftAt: null,
    muted: false,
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
  const { notices, unusedPhotos, userIds } = await withRetry(async () => {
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

    // Before anything changes, so that taking an invite back reaches them too.
    const asked = [...members.values()].map((place) => place.invitedUserId);
    const state: State = {
      ...(await loadInvitees(ops, user.id)),
      expenses: byId(loaded.expenses),
      group: row,
      members,
      news: [],
      rules: byId(loaded.rules),
      unusedPhotos: [],
    };
    // Now, because the rows themselves change below.
    const before = spentByMonth(loaded.expenses);
    const statements: Statement[] = [];
    for (const op of ops) statements.push(...(await plan(state, op, change)));
    const after = spentByMonth([...state.expenses.values()]);
    let budget: string | null = null;
    if (created || statements.length > 0) {
      const [first, ...rest] = [
        ...(created?.statements ?? []),
        lockGroup(groupId, row.seq),
        ...statements,
      ];
      if (first && row.budget && JSON.stringify(after) !== JSON.stringify(before)) {
        const answers = await runBatch(first, ...rest, readSpending(groupId));
        const now = byMonth(answers.at(-1) as Awaited<ReturnType<typeof readSpending>>);
        budget = budgetNews(row, { after, before, now }, today().slice(0, 7));
      } else if (first) await runBatch(first, ...rest);
    }
    return {
      notices: noticesOf({
        actor: user,
        budget,
        group: row,
        members: [...members.values()],
        news: state.news,
      }),
      unusedPhotos: state.unusedPhotos,
      userIds: [...active.map((place) => place.userId), ...asked, ...state.invitees],
    };
  });
  tellUsers(userIds, notices);
  forgetReceipts(groupId, unusedPhotos);
  return { ok: true };
};
