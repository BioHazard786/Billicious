import { expect, test } from "bun:test";

import type { Version } from "@/db/schema";

import { changesBetween } from "@/lib/changes";

const before = {
  amount: 50_000,
  category: "food",
  currency: "INR",
  date: "2026-12-29",
  notes: "",
  owed: { a: 25_000, s: 25_000 },
  paid: { a: 50_000 },
  splitMode: "equal",
  title: "Dinner",
} as Partial<Version> as Version;
const names = {
  category: ({ category }: Version) => category.toUpperCase(),
  person: (id: string) => ({ a: "Ali", o: "Omar", s: "Sara" })[id] ?? id,
};
const changes = (after: Partial<Version>) => changesBetween(before, { ...before, ...after }, names);

test("a new total is one change, although every share moves with it", () => {
  expect(changes({ amount: 65_000, owed: { a: 32_500, s: 32_500 }, paid: { a: 65_000 } })).toEqual([
    { from: "₹500", label: "Amount", to: "₹650" },
  ]);
});

test("names the people who came and went", () => {
  expect(changes({ owed: { o: 25_000, s: 25_000 }, paid: { s: 50_000 } })).toEqual([
    { from: "Ali", label: "Paid by", to: "Sara" },
    { from: "Ali, Sara", label: "Split between", to: "Omar, Sara" },
  ]);
});

test("other shares and longer texts are only mentioned", () => {
  expect(
    changes({ notes: "With tip", owed: { a: 10_000, s: 40_000 }, splitMode: "exact" }),
  ).toEqual([{ label: "How it is split" }, { label: "Notes" }]);
  expect(changes({ owed: { s: 25_000, a: 25_000 } })).toEqual([]);
});
