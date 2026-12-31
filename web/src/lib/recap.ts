import { lookOf, type OwnCategory } from "@/lib/categories";
import { balancesOf } from "@/lib/money/split";
import { byPerson, costsOf, sum, totalsBy } from "@/lib/spending";

type Row = Parameters<typeof costsOf>[0][number];

/** How someone stands. When nobody owes anything any more, everyone is at the party. */
export type Mood = "even" | "owed" | "owes" | "party";

const MOST_PARTS = 5;

/** What a group spent, in a few facts. Null while there is no expense to tell about. */
export const recapOf = (rows: Row[], own?: OwnCategory[]) => {
  const expenses = rows.filter((row) => row.kind === "expense");
  const [first] = expenses;
  const costs = costsOf(rows, null, own);
  const categories = totalsBy(costs, ({ category }) => category);
  const [most] = categories;
  if (!first || !most) return null;

  const balances = balancesOf(rows);
  const isSettled = Object.values(balances).every((amount) => amount === 0);
  const moodOf = (id: string): Mood => {
    const balance = balances[id] ?? 0;
    if (isSettled) return "party";
    return balance === 0 ? "even" : balance > 0 ? "owed" : "owes";
  };
  const spent = categories.filter(({ amount }) => amount > 0);
  const named = spent.length > MOST_PARTS ? spent.slice(0, MOST_PARTS - 1) : spent;
  const rest = sum(spent) - sum(named);
  const dates = rows
    .filter(({ kind }) => kind !== "payment")
    .map(({ date }) => date)
    .toSorted();
  const biggest = expenses.reduce((best, row) => (row.groupAmount > best.groupAmount ? row : best));
  return {
    biggest: { amount: biggest.groupAmount, look: lookOf(biggest, own), title: biggest.title },
    category: { amount: most.amount, look: most.costs[0]!.main },
    count: expenses.length,
    from: dates[0] ?? first.date,
    isSettled,
    /** The biggest categories, and the rest without a look. */
    parts: [
      ...named.map(({ amount, costs: its }) => ({ amount, look: its[0]!.main })),
      ...(rest > 0 ? [{ amount: rest, look: null }] : []),
    ],
    /** Whoever paid the most comes first. */
    people: byPerson(rows).map(({ id, paid }) => ({ id, mood: moodOf(id), paid })),
    to: dates.at(-1) ?? first.date,
    total: sum(costs),
  };
};
