import type { Version } from "@/db/schema";

import { formatMoney } from "@/lib/money/format";
import { swapRefund, type Amounts } from "@/lib/money/split";
import { showDate } from "@/lib/show-date";

export interface FieldChange {
  /** Left out, like `to`, when the values don't fit on a line. */
  from?: string;
  label: string;
  to?: string;
}

const shares = (amounts: Amounts) =>
  Object.entries(amounts)
    .filter(([, amount]) => amount > 0)
    .toSorted(([a], [b]) => (a < b ? -1 : 1));

/** What someone changed between two versions of an expense, in words. */
export const changesBetween = (
  old: Version,
  now: Version,
  names: { category: (key: string) => string; person: (memberId: string) => string },
): FieldChange[] => {
  const [before, after] = [swapRefund(old), swapRefund(now)];
  const changes: FieldChange[] = [];
  const compare = (label: string, read: (version: Version) => string) => {
    const [from, to] = [read(before), read(after)];
    if (from !== to) changes.push({ from, label, to });
    return from !== to;
  };
  const differs = (read: (version: Version) => unknown) =>
    JSON.stringify(read(before)) !== JSON.stringify(read(after));
  const people = (amounts: Amounts) =>
    shares(amounts)
      .map(([id]) => names.person(id))
      .toSorted((a, b) => a.localeCompare(b))
      .join(", ");

  compare("Kind", ({ kind }) => (kind === "refund" ? "Refund" : "Expense"));
  compare("Name", ({ title }) => title);
  const hasNewTotal = compare("Amount", ({ amount, currency }) => formatMoney(amount, currency));
  compare("Date", ({ date }) => showDate(date));
  compare("Category", ({ category }) => names.category(category));
  // A new total moves every share, so shares only count as changed when the total is the same.
  if (
    !compare(after.kind === "refund" ? "Money went to" : "Paid by", ({ paid }) => people(paid)) &&
    !hasNewTotal &&
    differs(({ paid }) => shares(paid))
  ) {
    changes.push({ label: after.kind === "refund" ? "Who got how much" : "Who paid how much" });
  }
  if (
    !compare("Split between", ({ owed }) => people(owed)) &&
    (differs(({ splitMode }) => splitMode) || (!hasNewTotal && differs(({ owed }) => shares(owed))))
  ) {
    changes.push({ label: "How it is split" });
  }
  if (differs(({ notes }) => notes)) changes.push({ label: "Notes" });
  return changes;
};
