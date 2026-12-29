import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";

import NoContent from "@/components/cats/no-content";
import { Segments } from "@/components/choices";
import { useCurrentGroup } from "@/components/group-context";
import { Page, TopBar } from "@/components/page";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CATEGORIES, type Category } from "@/lib/categories";
import { today } from "@/lib/dates";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { allocate } from "@/lib/money/split";
import { showMonth } from "@/lib/show-date";
import type { Expense } from "@/lib/store/store";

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

const CATEGORY_ROW = 48;

/** The category's circle and name, in front of its bar. */
const CategoryTick = ({ payload, y }: { payload: { value: Category }; y: number | string }) => {
  const { color, icon: Icon, label } = CATEGORIES[payload.value];
  return (
    <g transform={`translate(0 ${y})`}>
      <circle cx={16} cy={0} fill={color} r={16} />
      <Icon className="text-forest" height={16} width={16} x={8} y={-8} />
      <text className="fill-foreground! text-sm font-semibold" dominantBaseline="central" x={42}>
        {label}
      </text>
    </g>
  );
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
  const shown = picked ? costs.filter((row) => row.month === picked) : costs;
  const categories = [...Map.groupBy(shown, (row) => row.category)]
    .map(([category, rows]) => ({ amount: sum(rows), category }))
    .filter(({ amount }) => amount > 0)
    .toSorted((a, b) => b.amount - a.amount);

  return (
    <Page narrow>
      <TopBar back={{ params: { groupId: group.id }, to: "/groups/$groupId" }} title="Spending" />
      {costs.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <NoContent className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>Add an expense to see where the money goes.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="mt-6">
            <Segments
              label="Whose spending"
              onChange={setScope}
              options={[
                { label: "Your share", value: "mine" },
                { label: "Whole group", value: "everyone" },
              ]}
              value={scope}
            />
          </div>

          <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
            <p className="type-display text-5xl tabular-nums sm:text-6xl">{money(sum(shown))}</p>
            {/* The chart is mouse and touch only, so this is also its keyboard and screen reader version. */}
            <NativeSelect
              aria-label="Period"
              className="w-auto shrink-0"
              onChange={(event) => setPicked(event.currentTarget.value || null)}
              value={picked ?? ""}
            >
              <NativeSelectOption value="">All time</NativeSelectOption>
              {months.toReversed().map(({ amount, month }) => (
                <NativeSelectOption
                  aria-label={`${showMonth(`${month}-01`)}, ${money(amount)}`}
                  key={month}
                  value={month}
                >
                  {showMonth(`${month}-01`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>

          <ChartContainer
            aria-hidden="true"
            className="mt-8 aspect-auto h-52 w-full"
            config={{ amount: { color: "var(--chart-1)", label: "Spent" } }}
          >
            <BarChart
              accessibilityLayer={false}
              className="cursor-pointer"
              data={months}
              margin={{ bottom: 0, left: 0, right: 0, top: 8 }}
              onClick={({ activeLabel }) => {
                const month = String(activeLabel ?? "");
                if (month) setPicked(picked === month ? null : month);
              }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="month"
                interval={0}
                tickFormatter={(month: string) =>
                  new Intl.DateTimeFormat(undefined, {
                    month: months.length > 8 ? "narrow" : "short",
                    timeZone: "UTC",
                  }).format(Date.parse(`${month}-01`))
                }
                tickLine={false}
                tickMargin={8}
              />
              <YAxis
                axisLine={false}
                tickCount={4}
                tickFormatter={(amount: number) =>
                  new Intl.NumberFormat(undefined, {
                    currency: group.currency,
                    currencyDisplay: "narrowSymbol",
                    maximumFractionDigits: 1,
                    minimumFractionDigits: 0,
                    notation: "compact",
                    style: "currency",
                  }).format(amount / 10 ** currencyDigits(group.currency))
                }
                tickLine={false}
                width="auto"
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(amount) => (
                      <span className="font-medium tabular-nums">{money(Number(amount))}</span>
                    )}
                    labelFormatter={(_, [row]) => showMonth(`${row?.payload.month}-01`)}
                  />
                }
                isAnimationActive={false}
              />
              <Bar
                dataKey="amount"
                fill="var(--color-amount)"
                isAnimationActive={false}
                maxBarSize={28}
                minPointSize={(amount) => (amount ? 3 : 0)}
                radius={[4, 4, 0, 0]}
                shape={(bar: BarShapeProps) => (
                  <Rectangle
                    {...bar}
                    fillOpacity={picked && picked !== bar.payload.month ? 0.3 : 1}
                  />
                )}
              />
            </BarChart>
          </ChartContainer>

          <section className="mt-8">
            <h2 className="text-lg font-semibold tracking-tight">By category</h2>
            {categories.length === 0 ? (
              <p className="py-4 text-muted-foreground">Nothing spent this month.</p>
            ) : (
              <>
                <ul className="sr-only">
                  {categories.map(({ amount, category }) => (
                    <li key={category}>
                      {CATEGORIES[category].label}: {money(amount)}
                    </li>
                  ))}
                </ul>
                <ChartContainer
                  aria-hidden="true"
                  className="mt-2 aspect-auto w-full"
                  config={{ amount: { color: "var(--chart-1)", label: "Spent" } }}
                  style={{ height: categories.length * CATEGORY_ROW }}
                >
                  <BarChart
                    accessibilityLayer={false}
                    data={categories}
                    layout="vertical"
                    margin={{ bottom: 0, left: 0, right: 0, top: 0 }}
                  >
                    <XAxis hide type="number" />
                    <YAxis
                      axisLine={false}
                      dataKey="category"
                      interval={0}
                      tick={CategoryTick}
                      tickLine={false}
                      type="category"
                      width={132}
                    />
                    <Bar
                      barSize={12}
                      dataKey="amount"
                      fill="var(--color-amount)"
                      isAnimationActive={false}
                      minPointSize={3}
                      radius={[0, 4, 4, 0]}
                    />
                    <YAxis
                      axisLine={false}
                      dataKey="category"
                      interval={0}
                      orientation="right"
                      tick={{ className: "fill-foreground! text-sm font-semibold tabular-nums" }}
                      tickFormatter={(_, index) => money(categories[index]?.amount ?? 0)}
                      tickLine={false}
                      type="category"
                      // Measuring by itself runs before the font has loaded and cuts amounts off.
                      width={
                        16 + 9 * Math.max(...categories.map(({ amount }) => money(amount).length))
                      }
                      yAxisId="amounts"
                    />
                  </BarChart>
                </ChartContainer>
              </>
            )}
          </section>
        </>
      )}
    </Page>
  );
}
