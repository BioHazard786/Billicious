import { expect, test } from "bun:test";

import { budgetNews, budgetSpent, spentByMonth, type Budget } from "@/lib/budget";

const row = (amount: number, date: string, kind = "expense", deletedAt: number | null = null) => ({
  amount,
  date,
  deletedAt,
  groupAmount: amount,
  kind,
  owed: { a: amount },
  paid: { a: amount },
});
const news = (
  budget: Budget,
  before: Record<string, number>,
  after: typeof before,
  now: typeof before,
) => budgetNews({ budget, currency: "INR" }, { after, before, now }, "2026-12");

test("counts expenses, takes refunds off, and leaves out payments and deleted ones", () => {
  const months = spentByMonth([
    row(500, "2026-12-01"),
    row(200, "2026-12-31", "refund"),
    row(900, "2026-12-02", "payment"),
    row(900, "2026-12-02", "expense", 1),
    row(100, "2026-11-30"),
  ]);
  expect(months).toEqual({ "2026-11": 100, "2026-12": 300 });
  expect(budgetSpent({ amount: 1, period: "month" }, months, "2026-12")).toBe(300);
  expect(budgetSpent({ amount: 1, period: "total" }, months, "2026-12")).toBe(400);
});

test("says so once each time a line is crossed", () => {
  const monthly: Budget = { amount: 100_000, period: "month" };
  const month = (spent: number) => ({ "2026-12": spent });
  expect(news(monthly, {}, month(10_000), month(79_999))).toBeNull();
  expect(news(monthly, {}, month(10_000), month(80_000))).toBe(
    "Close to the budget for the month: ₹800 of ₹1,000 spent.",
  );
  expect(news(monthly, {}, month(10_000), month(95_000))).toBeNull();
  expect(news(monthly, {}, month(10_000), month(100_000))).toBe(
    "The budget for the month is used up: ₹1,000 of ₹1,000.",
  );
  expect(news(monthly, {}, month(10_000), month(120_000))).toBeNull();
  // From below 80% to above 100% at once is one message.
  expect(news(monthly, {}, month(90_000), month(150_000))).toContain("used up");
  // An edit counts by its difference, and a deletion never warns.
  expect(news(monthly, month(50_000), month(60_000), month(105_000))).toContain("used up");
  expect(news(monthly, month(50_000), {}, month(90_000))).toBeNull();
});

test("a finished month stays quiet, and a whole trip counts every month", () => {
  const old = { "2026-11": 200_000 };
  expect(news({ amount: 100_000, period: "month" }, {}, old, old)).toBeNull();
  expect(news({ amount: 100_000, period: "total" }, {}, old, old)).toBe(
    "The budget is used up: ₹2,000 of ₹1,000.",
  );
});
