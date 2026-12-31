import { formatMoney } from "@/lib/money/format";
import { costOf, type MoneyMove } from "@/lib/money/split";

export const BUDGET_PERIODS = ["month", "total"] as const;

/** What a group means to spend, each month or in all. */
export interface Budget {
  /** In the group's currency. */
  amount: number;
  period: (typeof BUDGET_PERIODS)[number];
}

type Row = MoneyMove & { date: string; deletedAt: number | null; kind: string };

/** What was spent in each month, as `yyyy-mm`. Refunds are taken off, and payments don't count. */
export const spentByMonth = (rows: Row[]) => {
  const months: Record<string, number> = {};
  for (const row of rows) {
    if (row.kind === "payment" || row.deletedAt !== null) continue;
    const month = row.date.slice(0, 7);
    months[month] = (months[month] ?? 0) + costOf(row, null);
  }
  return months;
};

const sum = (months: Record<string, number>) =>
  Object.values(months).reduce((all, part) => all + part, 0);

/** How much of the budget is used by now. Never below zero. */
export const budgetSpent = ({ period }: Budget, months: Record<string, number>, month: string) =>
  Math.max(0, period === "month" ? (months[month] ?? 0) : sum(months));

/**
 * What to tell the group when this change took what was spent over 80% or all of the budget, or null.
 * `before` and `after` hold only the expenses that changed, and `now` everything after the change.
 */
export const budgetNews = (
  { budget, currency }: { budget: Budget | null; currency: string },
  { after, before, now }: Record<"after" | "before" | "now", Record<string, number>>,
  /** Older months are over, so importing them says nothing. */
  since: string,
) => {
  if (!budget) return null;
  const isMonthly = budget.period === "month";
  const changes = isMonthly
    ? Object.keys(after)
        .filter((month) => month >= since)
        .map((month) => ({
          rise: (after[month] ?? 0) - (before[month] ?? 0),
          spent: now[month] ?? 0,
        }))
    : [{ rise: sum(after) - sum(before), spent: sum(now) }];
  const money = (amount: number) => formatMoney(amount, currency);
  const suffix = isMonthly ? " for the month" : "";
  for (const { rise, spent } of changes) {
    const crosses = (line: number) => spent >= line && spent - rise < line;
    if (crosses(budget.amount)) {
      return `The budget${suffix} is used up: ${money(spent)} of ${money(budget.amount)}.`;
    }
    if (crosses(budget.amount * 0.8)) {
      return `Close to the budget${suffix}: ${money(spent)} of ${money(budget.amount)} spent.`;
    }
  }
  return null;
};
