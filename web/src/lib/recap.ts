import { CATEGORIES, type Category } from "@/lib/categories";
import { costOf } from "@/lib/money/split";
import type { Expense } from "@/lib/store/store";

type Row = Pick<
  Expense,
  "amount" | "category" | "date" | "groupAmount" | "kind" | "owed" | "paid" | "title"
>;

const highest = <T>(amounts: Map<T, number>) =>
  [...amounts].reduce((best, next) => (next[1] > best[1] ? next : best));

/** What a group spent, in a few facts. Null while there is no expense to tell about. */
export const recapOf = (rows: Row[]) => {
  const costs = rows.filter((row) => row.kind !== "payment");
  const expenses = costs.filter((row) => row.kind === "expense");
  const [first] = expenses;
  if (!first) return null;

  const byCategory = new Map<Category, number>();
  const byPayer = new Map<string, number>();
  for (const row of costs) {
    const category = row.category in CATEGORIES ? (row.category as Category) : "general";
    byCategory.set(category, (byCategory.get(category) ?? 0) + costOf(row, null));
    // With the sides swapped, someone's cost is what they paid. A refund they got comes off.
    const flipped = { ...row, owed: row.paid, paid: row.owed };
    for (const id of Object.keys(row.kind === "refund" ? row.owed : row.paid)) {
      byPayer.set(id, (byPayer.get(id) ?? 0) + costOf(flipped, id));
    }
  }
  const dates = costs.map((row) => row.date).toSorted();
  const [category, categoryAmount] = highest(byCategory);
  const [payerId, payerAmount] = highest(byPayer);
  const biggest = expenses.reduce((best, row) => (row.groupAmount > best.groupAmount ? row : best));
  return {
    biggest: { amount: biggest.groupAmount, title: biggest.title },
    category: { amount: categoryAmount, label: CATEGORIES[category].label },
    count: expenses.length,
    from: dates[0] ?? first.date,
    payer: { amount: payerAmount, id: payerId },
    to: dates.at(-1) ?? first.date,
    total: costs.reduce((all, row) => all + costOf(row, null), 0),
  };
};
