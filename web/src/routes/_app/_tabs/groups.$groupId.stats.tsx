import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import NoContent from "@/components/cats/no-content";
import { Segments } from "@/components/choices";
import { CategoryCircle } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { Page, TopBar } from "@/components/page";
import { Button } from "@/components/ui/button";
import { CATEGORIES, type Category } from "@/lib/categories";
import { today } from "@/lib/dates";
import { formatMoney } from "@/lib/money/format";
import { allocate } from "@/lib/money/split";
import { showMonth } from "@/lib/show-date";
import type { Expense } from "@/lib/store/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/stats")({ component: Stats });

const FEWEST_MONTHS = 6;
const MOST_MONTHS = 12;

/** The latest months up to now, empty ones included, so gaps in spending show as gaps. */
const lastMonths = (first: string) => {
  const months: string[] = [];
  let [year = 0, month = 0] = today().split("-").map(Number);
  do {
    months.unshift(`${year}-${String(month).padStart(2, "0")}`);
    [year, month] = month === 1 ? [year - 1, 12] : [year, month - 1];
  } while (
    months.length < FEWEST_MONTHS ||
    (months.length < MOST_MONTHS && (months[0] ?? "") > first)
  );
  return months;
};

function Stats() {
  const { expenses, group, me } = useCurrentGroup();
  const [scope, setScope] = useState<"everyone" | "mine">("mine");
  const [picked, setPicked] = useState<string | null>(null);
  const money = (amount: number) => formatMoney(amount, group.currency);

  const costOf = (expense: Expense) =>
    scope === "everyone"
      ? expense.groupAmount
      : (allocate(expense.groupAmount, expense.owed)[me.id] ?? 0);
  const costs = expenses
    .filter((expense) => expense.kind === "expense")
    .map((expense) => ({
      amount: costOf(expense),
      category: expense.category in CATEGORIES ? (expense.category as Category) : "general",
      month: expense.date.slice(0, 7),
    }));
  const sum = (rows: typeof costs) => rows.reduce((all, row) => all + row.amount, 0);

  const months = lastMonths(costs.at(-1)?.month ?? today().slice(0, 7)).map((month) => ({
    amount: sum(costs.filter((row) => row.month === month)),
    month,
  }));
  const tallest = Math.max(1, ...months.map(({ amount }) => amount));
  const shown = picked ? costs.filter((row) => row.month === picked) : costs;
  const categories = [...Map.groupBy(shown, (row) => row.category)]
    .map(([category, rows]) => ({ amount: sum(rows), category }))
    .filter(({ amount }) => amount > 0)
    .toSorted((a, b) => b.amount - a.amount);
  const largest = Math.max(1, ...categories.map(({ amount }) => amount));

  return (
    <Page narrow>
      <TopBar back={{ params: { groupId: group.id }, to: "/groups/$groupId" }} title="Spending" />
      {costs.length === 0 ? (
        <div className="flex flex-col items-center gap-5 py-16 text-center">
          <NoContent className="h-40 text-forest dark:text-lime" />
          <p className="text-muted-foreground">Add an expense to see where the money goes.</p>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <Segments
              label="Whose spending"
              name="scope"
              onChange={setScope}
              options={[
                { label: "Your share", value: "mine" },
                { label: "Whole group", value: "everyone" },
              ]}
              value={scope}
            />
          </div>

          <p className="mt-8 text-sm font-medium text-muted-foreground">
            {picked ? showMonth(`${picked}-01`) : "All time"}
          </p>
          <p className="mt-2 type-display text-5xl tabular-nums sm:text-6xl">{money(sum(shown))}</p>

          <section aria-label="By month" className="mt-8">
            {/* Each column is a button that filters the list below, so its hit area is full height. */}
            <ul className="flex h-44 items-stretch gap-1">
              {months.map(({ amount, month }) => (
                <li className="flex max-w-20 min-w-0 flex-1" key={month}>
                  <button
                    aria-label={`${showMonth(`${month}-01`)}: ${money(amount)}`}
                    aria-pressed={picked === month}
                    className="group/column flex w-full flex-col items-center justify-end gap-2 rounded-xl px-0.5 pt-1 pb-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => setPicked(picked === month ? null : month)}
                    title={money(amount)}
                    type="button"
                  >
                    <span className="flex w-full flex-1 items-end justify-center border-b">
                      <span
                        className={cn(
                          "w-full max-w-7 rounded-t bg-forest dark:bg-lime",
                          picked && picked !== month && "opacity-30",
                        )}
                        style={{
                          height: amount ? `max(3px, ${(amount / tallest) * 100}%)` : 0,
                        }}
                      />
                    </span>
                    <span
                      className={cn(
                        "text-xs text-muted-foreground",
                        picked === month && "font-semibold text-foreground",
                      )}
                    >
                      {new Intl.DateTimeFormat(undefined, {
                        month: months.length > 8 ? "narrow" : "short",
                        timeZone: "UTC",
                      }).format(Date.parse(`${month}-01`))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-tight">By category</h2>
              {picked ? (
                <Button onClick={() => setPicked(null)} size="sm" variant="secondary">
                  Show all time
                </Button>
              ) : null}
            </div>
            {categories.length === 0 ? (
              <p className="py-4 text-muted-foreground">Nothing spent this month.</p>
            ) : (
              <ul className="mt-2">
                {categories.map(({ amount, category }) => (
                  <li className="flex items-center gap-4 py-2.5" key={category}>
                    <CategoryCircle category={category} />
                    <div className="min-w-0 flex-1">
                      <p className="flex justify-between gap-3">
                        <span className="font-semibold">{CATEGORIES[category].label}</span>
                        <span className="font-semibold tabular-nums">{money(amount)}</span>
                      </p>
                      <div
                        className="mt-2 h-2 rounded-r bg-forest dark:bg-lime"
                        style={{ width: `max(3px, ${(amount / largest) * 100}%)` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Page>
  );
}
