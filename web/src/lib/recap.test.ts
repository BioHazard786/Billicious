import { expect, test } from "bun:test";

import { recapOf } from "@/lib/recap";

const row = (
  title: string,
  groupAmount: number,
  { category = "food", date = "2026-12-20", kind = "expense", payer = "a" } = {},
) => {
  const sides = { owed: { a: 1, b: 1 }, paid: { [payer]: 1 } };
  // A refund is saved with its sides swapped.
  const { owed, paid } = kind === "refund" ? { owed: sides.paid, paid: sides.owed } : sides;
  return {
    amount: groupAmount,
    category,
    date,
    groupAmount,
    kind,
    owed,
    paid,
    title,
  } as Parameters<typeof recapOf>[0][number];
};

test("takes refunds off the total, the category and whoever got them", () => {
  const rows = [
    row("Hotel", 9000, { category: "travel", date: "2026-12-21" }),
    row("Deposit back", 6000, { category: "travel", date: "2026-12-29", kind: "refund" }),
    row("Dinner", 4000, { payer: "b" }),
    row("Settling", 99_000, { date: "2027-01-05", kind: "payment", payer: "b" }),
  ];
  expect(recapOf(rows)).toEqual({
    biggest: { amount: 9000, title: "Hotel" },
    category: { amount: 4000, label: "Food & Drinks" },
    count: 2,
    from: "2026-12-20",
    payer: { amount: 4000, id: "b" },
    to: "2026-12-29",
    total: 7000,
  });
});

test("has nothing to tell without an expense", () => {
  expect(recapOf([])).toBeNull();
  expect(recapOf([row("Settling", 100, { kind: "payment" })])).toBeNull();
});
