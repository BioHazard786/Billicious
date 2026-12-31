import { expect, test } from "bun:test";

import cases from "../../../../shared/split-cases.json";
import {
  type Amounts,
  allocate,
  balancesOf,
  convert,
  costOf,
  directDebts,
  type MoneyMove,
  simplify,
  splitItems,
} from "@/lib/money/split";

const total = (amounts: Amounts) => Object.values(amounts).reduce((all, part) => all + part, 0);
/** JSON imports give each case its own shape; the code under test wants plain records. */
const amounts = (value: object) => value as Amounts;

for (const { name, total: all, want, weights } of cases.allocate) {
  test(`allocate: ${name}`, () => expect(allocate(all, amounts(weights))).toEqual(amounts(want)));
}
for (const { items, name, total: all, want } of cases.items) {
  test(`items: ${name}`, () => expect(splitItems(all, items)).toEqual(amounts(want)));
}
for (const { amount, from, name, rate, to, want } of cases.convert) {
  test(`convert: ${name}`, () => expect(convert(amount, rate, from, to)).toBe(want));
}
for (const { moves: rows, name, spent, want } of cases.balances) {
  const moves = rows.map((row) => ({ ...row, owed: amounts(row.owed), paid: amounts(row.paid) }));
  test(`balances: ${name}`, () => {
    expect(balancesOf(moves)).toEqual(amounts(want));
    for (const [id, cost] of Object.entries(spent)) {
      expect(moves.reduce((all, move) => all + costOf(move, id), 0)).toBe(cost);
    }
  });
}
for (const { balances, name, want } of cases.simplify) {
  test(`simplify: ${name}`, () => expect(simplify(amounts(balances))).toEqual(want));
}

test("nothing to split between is an error, not a silent loss", () => {
  expect(() => allocate(100, {})).toThrow();
  expect(() => allocate(100, { a: 0 })).toThrow();
});

test("random groups always add up, whatever the currency", () => {
  // A fixed seed, so a failure can be repeated.
  let seed = 42;
  const random = (max: number) => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed % max;
  };
  for (let round = 0; round < 500; round += 1) {
    const ids = Array.from({ length: 2 + random(7) }, (_, index) => `m${index}`);
    const weights = () =>
      Object.fromEntries(ids.map((id, index) => [id, index === 0 ? 1 + random(50) : random(50)]));
    const moves: MoneyMove[] = Array.from({ length: 1 + random(12) }, () => {
      const amount = 1 + random(1_000_000);
      return {
        amount,
        groupAmount: random(2) ? amount : 1 + random(1_000_000),
        owed: allocate(amount, weights()),
        paid: allocate(amount, weights()),
      };
    });
    for (const move of moves) {
      expect(total(move.owed)).toBe(move.amount);
      expect(total(move.paid)).toBe(move.amount);
    }
    const balances = balancesOf(moves);
    expect(total(balances)).toBe(0);

    const simple = simplify(balances);
    expect(simple.length).toBeLessThan(ids.length);
    // Paying every listed debt must leave everyone at zero, both ways of listing them.
    for (const debts of [simple, directDebts(moves)]) {
      const after = { ...balances };
      for (const { amount, from, to } of debts) {
        expect(amount).toBeGreaterThan(0);
        after[from] = (after[from] ?? 0) + amount;
        after[to] = (after[to] ?? 0) - amount;
      }
      expect(Object.values(after).every((left) => left === 0)).toBe(true);
    }
  }
});
