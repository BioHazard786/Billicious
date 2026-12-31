import { expect, test } from "bun:test";

import type { ExpenseRow } from "@/db/schema";

import {
  crossRate,
  draftOf,
  finishDraft,
  newDraft,
  newItem,
  splitToKeep,
  usualSplit,
  type Draft,
} from "@/lib/draft";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import { balancesOf, costOf } from "@/lib/money/split";

test("reads amounts the way people write them", () => {
  const cases: [string, number, number | null][] = [
    ["12", 2, 1200],
    ["12.5", 2, 1250],
    ["12,50", 2, 1250],
    ["1,234.50", 2, 123_450],
    ["1.234,50", 2, 123_450],
    ["1,23,456", 2, 12_345_600],
    ["1,234", 2, 123_400],
    [" 1 234,5 ", 2, 123_450],
    [".5", 2, 50],
    ["5.", 2, 500],
    ["1,234", 0, 1234],
    ["1.234", 3, 1234],
    ["12.345", 2, 1_234_500],
    ["12.3456", 2, null],
    ["12.5", 0, null],
    ["-5", 2, null],
    ["", 2, null],
    [".", 2, null],
    ["abc", 2, null],
    ["1e5", 2, null],
    ["99999999999999", 2, null],
  ];
  for (const [text, digits, units] of cases) {
    expect([text, digits, parseUnits(text, digits)]).toEqual([text, digits, units]);
  }
});

test("text and units go both ways", () => {
  for (const digits of [0, 2, 3]) {
    for (const units of [0, 1, 10, 99, 100, 1200, 123_456]) {
      expect(parseUnits(unitsToText(units, digits), digits)).toBe(units);
    }
  }
});

const base = (change: Partial<Draft>): Draft => ({
  ...newDraft({ currency: "INR", date: "2026-12-29", members: ["a", "b", "c"], payer: "a" }),
  amount: "100",
  title: "Dinner",
  ...change,
});

const owed = (change: Partial<Draft>) => {
  const { money, problem } = finishDraft(base(change), "INR");
  return money ? money.owed : problem.message;
};

test("every way to split", () => {
  expect(owed({})).toEqual({ a: 3334, b: 3333, c: 3333 });
  expect(owed({ included: [] })).toBe("Pick who shares this");
  expect(owed({ exact: { a: "60", b: "40", c: "" }, splitMode: "exact" })).toEqual({
    a: 6000,
    b: 4000,
  });
  expect(owed({ exact: { a: "60" }, splitMode: "exact" })).toBe("₹40 left to assign");
  expect(owed({ exact: { a: "160" }, splitMode: "exact" })).toBe("₹60 too much");
  expect(owed({ percent: { a: "12.5", b: "87.5" }, splitMode: "percent" })).toEqual({
    a: 1250,
    b: 8750,
  });
  expect(owed({ percent: { a: "50" }, splitMode: "percent" })).toBe("50% left to assign");
  expect(owed({ shares: { a: "2", b: "0.5" }, splitMode: "shares" })).toEqual({ a: 8000, b: 2000 });
  expect(owed({ shares: {}, splitMode: "shares" })).toBe("Give someone at least one share");
  const items = [
    newItem({ amount: "60", members: ["a"], name: "Fish" }),
    newItem({ amount: "20", members: ["b"], name: "Tea" }),
    newItem(),
  ];
  expect(owed({ items, splitMode: "items" })).toEqual({ a: 7500, b: 2500 });
  expect(owed({ items: [newItem({ amount: "5", name: "Tea" })], splitMode: "items" })).toBe(
    "Who had “Tea”?",
  );
});

test("several people can pay", () => {
  const { money } = finishDraft(base({ paid: { a: "70", b: "30" }, payer: null }), "INR");
  expect(money?.paid).toEqual({ a: 7000, b: 3000 });
  const { problem } = finishDraft(base({ paid: { a: "70" }, payer: null }), "INR");
  expect(problem?.message).toBe("Who paid: ₹30 left to assign");
});

test("another currency is converted once, and editing something else keeps it", () => {
  const draft = base({ amount: "10", currency: "USD", rate: "88.1234567" });
  const { money } = finishDraft(draft, "INR");
  expect(money?.amount).toBe(1000);
  expect(money?.groupAmount).toBe(88_123);
  const row = { ...money, date: "2026-12-29" } as ExpenseRow;
  const again = draftOf(row, { categories: [], currency: "INR" });
  again.title = "Lunch";
  expect(finishDraft(again, "INR", row).money?.groupAmount).toBe(88_123);
  expect(finishDraft(base({ currency: "USD" }), "INR").problem?.field).toBe("rate");
  expect(crossRate({ EUR: 1, INR: 100, USD: 1.25 }, "USD", "INR")).toBe("80");
  expect(crossRate({ EUR: 1 }, "USD", "INR")).toBeNull();
});

test("a saved expense opens in the form unchanged", () => {
  const drafts = [
    base({}),
    base({ percent: { a: "12.5", b: "87.5" }, splitMode: "percent" }),
    base({ shares: { a: "2", b: "0.5" }, splitMode: "shares" }),
    base({ exact: { a: "60", b: "40" }, splitMode: "exact" }),
    base({ paid: { a: "70", b: "30" }, payer: null }),
    base({
      items: [newItem({ amount: "80", members: ["a", "b"], name: "Fish" })],
      splitMode: "items",
    }),
  ];
  for (const draft of drafts) {
    const { money } = finishDraft(draft, "INR");
    const row = { ...money, date: "2026-12-29" } as ExpenseRow;
    expect(
      finishDraft(draftOf(row, { categories: [], currency: "INR" }), "INR", row).money,
    ).toEqual(money);
  }
});

test("a refund cancels its expense exactly, and opens in the form as it was typed", () => {
  const drafts: Partial<Draft>[] = [
    {},
    { percent: { a: "20", b: "30", c: "50" }, splitMode: "percent" },
    { paid: { a: "33.34", b: "66.67" }, payer: null },
    { currency: "USD", rate: "83.4567" },
  ];
  for (const change of drafts) {
    const draft = base({ amount: "100.01", ...change });
    const expense = finishDraft(draft, "INR").money!;
    const refund = finishDraft({ ...draft, kind: "refund" }, "INR").money!;
    expect(refund.kind).toBe("refund");
    for (const left of Object.values(balancesOf([expense, refund]))) expect(left).toBe(0);
    for (const id of ["a", "b", "c", null]) {
      expect(costOf(expense, id) + costOf(refund, id)).toBe(0);
    }
    const opened = draftOf({ ...refund, date: "2026-12-29" } as ExpenseRow, {
      categories: [],
      currency: "INR",
    });
    expect(opened.kind).toBe("refund");
    expect(finishDraft(opened, "INR", refund).money).toEqual(refund);
  }
  expect(finishDraft(base({ kind: "refund", title: "" }), "INR").money?.title).toBe("Refund");
});

test("a usual split starts the next expense, and copes with someone leaving", () => {
  const keep = (change: Partial<Draft>) => {
    const draft = base(change);
    return splitToKeep(draft, finishDraft(draft, "INR").money!);
  };
  const owed = (change: Partial<Draft> | null) =>
    finishDraft(base(change ?? {}), "INR").money?.owed;

  const percent = keep({ percent: { a: "60", b: "40" }, splitMode: "percent" })!;
  expect(percent).toEqual({ mode: "percent", weights: { a: 6000, b: 4000 } });
  expect(owed(usualSplit(percent, ["a", "b", "c"]))).toEqual({ a: 6000, b: 4000 });
  expect(usualSplit(percent, ["a", "c"])).toBeNull();

  const shares = keep({ shares: { a: "2", b: "1", c: "1" }, splitMode: "shares" })!;
  expect(owed(usualSplit(shares, ["a", "b"]))).toEqual({ a: 6667, b: 3333 });

  const equal = keep({ included: ["a", "b"] })!;
  expect(owed(usualSplit(equal, ["a", "b", "c"]))).toEqual({ a: 5000, b: 5000 });
  expect(usualSplit(equal, ["c"])).toBeNull();

  expect(keep({ exact: { a: "100" }, splitMode: "exact" })).toBeNull();
});
