import type { GroupSummary } from "@/lib/store/hooks";
import type { Member } from "@/lib/store/store";

interface Place {
  id: string;
  name: string;
}

/** The other person in a two-person group. */
export const friendIn = <T extends Place>({
  me,
  members,
}: {
  me: Place;
  members: Map<string, T>;
}) => [...members.values()].find((member) => member.id !== me.id);

/** A friend's group goes by the friend's name, whatever each of them called it. */
export const groupTitle = (summary: {
  group: { direct: boolean; name: string };
  me: Place;
  members: Map<string, Place>;
}) => (summary.group.direct ? friendIn(summary)?.name : undefined) ?? summary.group.name;

export interface Friend {
  /** The account, or the place in the group for someone without one. */
  id: string;
  person: Member;
  /** The groups you are in together. Positive: they pay you. `placeId` is them in that group. */
  shared: { amount: number; placeId: string; summary: GroupSummary }[];
}

/** Everyone this person shares a group with. Someone who has joined is one friend across groups. */
export const friendsOf = (summaries: GroupSummary[]): Friend[] => {
  const friends = new Map<string, Friend>();
  for (const summary of summaries) {
    const { debts, me, members } = summary;
    for (const person of members.values()) {
      if (person.id === me.id) continue;
      const amount = debts.reduce(
        (all, debt) =>
          debt.from === person.id && debt.to === me.id
            ? all + debt.amount
            : debt.from === me.id && debt.to === person.id
              ? all - debt.amount
              : all,
        0,
      );
      if (person.leftAt !== null && amount === 0) continue;
      const id = person.userId ?? person.id;
      const friend = friends.get(id) ?? { id, person, shared: [] };
      friend.shared.push({ amount, placeId: person.id, summary });
      friends.set(id, friend);
    }
  }
  return [...friends.values()].toSorted((a, b) => a.person.name.localeCompare(b.person.name));
};

export interface FriendTotal {
  /** What is left when the groups are counted together. Positive: they pay you. */
  amount: number;
  currency: string;
  /** The groups that aren't even. */
  open: Friend["shared"];
}

/** What is open with a friend in each currency. Currencies are never added together. */
export const totalsWith = ({ shared }: Friend): FriendTotal[] =>
  [
    ...Map.groupBy(
      shared.filter(({ amount }) => amount !== 0),
      ({ summary }) => summary.group.currency,
    ),
  ].map(([currency, open]) => ({
    amount: open.reduce((all, { amount }) => all + amount, 0),
    currency,
    open,
  }));

/**
 * One payment in each open group, in the direction that evens it out.
 * shortcut: in a simplified group of five or more, a payment now and then reroutes a small debt back
 * to the same friend. Balances stay right; pairing people in a fixed order in `simplify` would end it.
 */
export const paymentsFor = ({ currency, open }: FriendTotal) =>
  open.map(({ amount, placeId, summary: { group, me } }) => ({
    amount: Math.abs(amount),
    currency,
    from: amount > 0 ? placeId : me.id,
    groupId: group.id,
    to: amount > 0 ? me.id : placeId,
  }));
