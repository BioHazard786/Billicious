import { expect, test } from "bun:test";

import { balancesOf, directDebts, type MoneyMove } from "@/lib/money/split";

import { friendsOf, paymentsFor, totalsWith } from "@/lib/store/friends";
import type { GroupSummary } from "@/lib/store/hooks";
import type { Expense, Group, Member } from "@/lib/store/store";

const PEOPLE = ["me", "sara", "omar", "zoe", "nour"];

const summaryOf = (id: string, currency: string, moves: MoneyMove[]) => {
  const members = PEOPLE.map(
    (person) => ({ id: `${id}-${person}`, leftAt: null, name: person, userId: person }) as Member,
  );
  const balances = balancesOf(moves);
  return {
    balances,
    debts: directDebts(moves),
    expenses: moves as Expense[],
    group: { currency, id } as Group,
    lastUsed: 0,
    me: members[0]!,
    members: new Map(members.map((member) => [member.id, member])),
    used: true,
  } satisfies GroupSummary;
};
const move = (amount: number, paid: string, owed: string): MoneyMove => ({
  amount,
  groupAmount: amount,
  owed: { [owed]: amount },
  paid: { [paid]: amount },
});
const sara = (summaries: GroupSummary[]) =>
  friendsOf(summaries).find((friend) => friend.id === "sara")!;

test("a friend is one person across groups, with a total for each currency", () => {
  const friend = sara([
    summaryOf("a", "INR", [move(500, "a-sara", "a-me")]),
    summaryOf("b", "INR", [move(200, "b-me", "b-sara")]),
    summaryOf("c", "EUR", [move(70, "c-me", "c-sara")]),
    summaryOf("d", "INR", []),
  ]);
  const totals = totalsWith(friend);
  expect(friend.shared).toHaveLength(4);
  expect(totals.map(({ amount, currency }) => [currency, amount])).toEqual([
    ["INR", -300],
    ["EUR", 70],
  ]);
  expect(paymentsFor(totals[0]!)).toEqual([
    { amount: 500, currency: "INR", from: "a-me", groupId: "a", to: "a-sara" },
    { amount: 200, currency: "INR", from: "b-sara", groupId: "b", to: "b-me" },
  ]);
});

test("settling a friend leaves nothing between the two of you", () => {
  let seed = 7;
  const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
  for (let round = 0; round < 2000; round += 1) {
    const moves = Array.from({ length: 1 + random(8) }, () => {
      const paid = random(PEOPLE.length);
      const owed = (paid + 1 + random(PEOPLE.length - 1)) % PEOPLE.length;
      return move(1 + random(500), `g-${PEOPLE[paid]}`, `g-${PEOPLE[owed]}`);
    });
    const [total] = totalsWith(sara([summaryOf("g", "INR", moves)]));
    if (!total) continue;
    const after = [
      ...moves,
      ...paymentsFor(total).map(({ amount, from, to }) => move(amount, from, to)),
    ];
    expect(totalsWith(sara([summaryOf("g", "INR", after)]))).toEqual([]);
  }
});
