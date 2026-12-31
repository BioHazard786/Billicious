import { expect, test } from "bun:test";

import { recapOf } from "@/lib/recap";
import { MOST_CATS, placeCats, titleLines } from "@/lib/recap-picture";

const row = (
  title: string,
  groupAmount: number,
  { category = "food", date = "2026-12-20", kind = "expense", payer = "a" } = {},
) => {
  const sides = { owed: { a: 1, b: 1 }, paid: { [payer]: 1 } };
  // A refund is saved with its sides swapped.
  const { owed, paid } = kind === "refund" ? { owed: sides.paid, paid: sides.owed } : sides;
  return {
    id: title,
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
  expect(recapOf(rows)).toMatchObject({
    biggest: { amount: 9000, title: "Hotel" },
    category: { amount: 4000, look: { label: "Food & Drinks" } },
    count: 2,
    from: "2026-12-20",
    parts: [{ amount: 4000 }, { amount: 3000 }],
    to: "2026-12-29",
    total: 7000,
  });
  expect(recapOf(rows)?.people[0]).toMatchObject({ id: "b", paid: 4000 });
});

test("everyone has a mood, and it is a party once all is settled", () => {
  const moods = (...rows: Parameters<typeof recapOf>[0]) =>
    recapOf(rows)?.people.map(({ id, mood }) => [id, mood]);
  const dinner = { ...row("Dinner", 100), owed: { a: 50, b: 50 }, paid: { a: 100 } };
  const back = { ...row("Paid back", 50, { kind: "payment" }), owed: { a: 50 }, paid: { b: 50 } };
  expect(moods(dinner)).toEqual([
    ["a", "owed"],
    ["b", "owes"],
  ]);
  expect(moods(dinner, back)).toEqual([
    ["a", "party"],
    ["b", "party"],
  ]);
});

test("cats stay inside the picture, however many there are", () => {
  for (let count = 1; count <= MOST_CATS; count += 1) {
    const places = placeCats(count);
    expect(places).toHaveLength(count);
    for (const { middle, size } of places) {
      expect(middle - size / 2).toBeGreaterThan(-20);
      expect(middle + size / 2).toBeLessThan(1100);
    }
  }
});

test("has nothing to tell without an expense", () => {
  expect(recapOf([])).toBeNull();
  expect(recapOf([row("Settling", 100, { kind: "payment" })])).toBeNull();
});

test("a long name goes on two lines, and a long word stays whole", () => {
  expect(titleLines("GOA TRIP")).toEqual(["GOA TRIP"]);
  expect(titleLines("HAMPI WITH THE WHOLE COLLEGE GANG")).toEqual([
    "HAMPI WITH THE",
    "WHOLE COLLEGE GANG",
  ]);
  expect(titleLines("DONAUDAMPFSCHIFFFAHRT")).toEqual(["DONAUDAMPFSCHIFFFAHRT"]);
});
