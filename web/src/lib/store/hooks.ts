import { eq, useLiveQuery } from "@tanstack/react-db";
import { createContext, useContext, useSyncExternalStore } from "react";

import {
  balancesOf,
  directDebts,
  netOf,
  simplify,
  type Amounts,
  type MoneyMove,
} from "@/lib/money/split";

import { tonesOf } from "@/lib/tones";

import type { Expense, Group, Member, Store } from "./store";

export const StoreContext = createContext<Store | null>(null);

export const useStore = () => {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Used outside the signed-in app");
  return store;
};

export const useStoreStatus = () => {
  const { getStatus, subscribe } = useStore();
  return useSyncExternalStore(subscribe, getStatus);
};

/** This person as the server knows them now, or null before the first sync. */
export const useMe = () => {
  const store = useStore();
  const { data } = useLiveQuery({ query: (q) => q.from({ m: store.me }) });
  return data[0] ?? null;
};

export const useInvites = () => {
  const store = useStore();
  const { data } = useLiveQuery({ query: (q) => q.from({ i: store.invites }) });
  return data;
};

export const useRejected = () => {
  const { rejected } = useStore();
  return useSyncExternalStore(rejected.subscribe, rejected.get);
};

export const debtsOf = (group: Group, balances: Amounts, moves: MoneyMove[]) =>
  group.simplify ? simplify(balances) : directDebts(moves);

const newestFirst = (a: Expense, b: Expense) =>
  a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1;

/** One group with everything its screens show, or null when this person can't see it. */
export const useGroup = (groupId: string) => {
  const store = useStore();
  const { data: groups } = useLiveQuery({
    query: (q) => q.from({ g: store.groups }).where(({ g }) => eq(g.id, groupId)),
  });
  const { data: members } = useLiveQuery({
    query: (q) => q.from({ m: store.members }).where(({ m }) => eq(m.groupId, groupId)),
  });
  const { data: expenses } = useLiveQuery({
    query: (q) => q.from({ e: store.expenses }).where(({ e }) => eq(e.groupId, groupId)),
  });
  const { data: rules } = useLiveQuery({
    query: (q) => q.from({ r: store.recurring }).where(({ r }) => eq(r.groupId, groupId)),
  });

  const group = groups[0];
  const me = members.find((member) => member.userId === store.user.id);
  if (!group || !me) return null;

  const balances = balancesOf(expenses);
  return {
    active: members
      .filter((member) => member.leftAt === null)
      .toSorted((a, b) => Number(b === me) - Number(a === me) || a.name.localeCompare(b.name)),
    balances,
    debts: debtsOf(group, balances, expenses),
    expenses: expenses.toSorted(newestFirst),
    group,
    me,
    members: new Map(members.map((member) => [member.id, member])),
    rules,
  };
};

export type GroupData = NonNullable<ReturnType<typeof useGroup>>;

export interface GroupSummary {
  balances: Amounts;
  debts: ReturnType<typeof debtsOf>;
  group: Group;
  lastUsed: number;
  me: Member;
  members: Map<string, Member>;
  /** Whether it has any expense or payment. */
  used: boolean;
}

/** Every group with its balances, the most recently used first. */
export const useSummaries = (): GroupSummary[] => {
  const store = useStore();
  const { data: groups } = useLiveQuery({ query: (q) => q.from({ g: store.groups }) });
  const { data: members } = useLiveQuery({ query: (q) => q.from({ m: store.members }) });
  const { data: expenses } = useLiveQuery({ query: (q) => q.from({ e: store.expenses }) });

  const membersBy = Map.groupBy(members, (member) => member.groupId);
  const expensesBy = Map.groupBy(expenses, (expense) => expense.groupId);
  return groups
    .flatMap((group) => {
      const people = membersBy.get(group.id) ?? [];
      const me = people.find((member) => member.userId === store.user.id);
      if (!me) return [];
      const moves = expensesBy.get(group.id) ?? [];
      const balances = balancesOf(moves);
      return {
        balances,
        debts: debtsOf(group, balances, moves),
        group,
        lastUsed: moves.reduce((last, move) => Math.max(last, move.updatedAt), group.createdAt),
        me,
        members: new Map(people.map((member) => [member.id, member])),
        used: moves.length > 0,
      };
    })
    .toSorted((a, b) => b.lastUsed - a.lastUsed);
};

/** The color of each group. Friends are counted apart, so they never use up a color of a real group. */
export const useTones = () => {
  const store = useStore();
  const { data: groups } = useLiveQuery({ query: (q) => q.from({ g: store.groups }) });
  return new Map(
    [true, false].flatMap((direct) => [
      ...tonesOf(groups.filter((group) => group.direct === direct)),
    ]),
  );
};

/** People on Billicious who are in some group with this person already. */
export const useMates = () => {
  const store = useStore();
  const { data: members } = useLiveQuery({ query: (q) => q.from({ m: store.members }) });
  const mates = new Map<string, { image: string | null; name: string; userId: string }>();
  for (const { image, name, userId } of members) {
    if (userId && userId !== store.user.id) mates.set(userId, { image, name, userId });
  }
  return [...mates.values()].toSorted((a, b) => a.name.localeCompare(b.name));
};

/** Asked to join and hasn't answered yet. */
export const isWaiting = (place: Member) =>
  place.invitedUserId !== null &&
  place.declinedAt === null &&
  (place.leftAt === null || place.userId === place.invitedUserId);

/** The other person in a two-person group. */
export const friendIn = ({ me, members }: Pick<GroupSummary, "me" | "members">) =>
  [...members.values()].find((member) => member.id !== me.id);

/** A friend's group goes by the friend's name, whatever each of them called it. */
export const groupTitle = (summary: Pick<GroupSummary, "group" | "me" | "members">) =>
  (summary.group.direct ? friendIn(summary)?.name : undefined) ?? summary.group.name;

export const shareOf = (expense: Expense, memberId: string) => netOf(expense)[memberId] ?? 0;
