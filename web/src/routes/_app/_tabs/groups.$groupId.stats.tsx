import { ShareNetworkIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";

import Sipping from "@/components/cats/sipping";
import { BudgetBar } from "@/components/budget-bar";
import { CategoryIcon } from "@/components/category-circle";
import { Segments } from "@/components/choices";
import { FitAmount } from "@/components/fit-amount";
import { useCurrentGroup } from "@/components/group-context";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { lookOf, placeOf } from "@/lib/categories";
import { today } from "@/lib/dates";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { costOf } from "@/lib/money/split";
import { showMonth } from "@/lib/show-date";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/stats")({ component: Stats });

/** From here a band is tall enough for its amount to go big. */
const BIG_SHARE = 0.25;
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

const percent = new Intl.NumberFormat(undefined, { style: "percent" });

function Stats() {
  const { expenses, group, me } = useCurrentGroup();
  const leave = useLeave({ params: { groupId: group.id }, to: "/groups/$groupId" });
  const [scope, setScope] = useState<"everyone" | "mine">("mine");
  const [picked, setPicked] = useState<string | null>(null);
  const money = (amount: number) => formatMoney(amount, group.currency);

  const lookOfMain = (category: string) => lookOf({ category, sub: "" }, group.categories);

  const costs = expenses
    .filter((expense) => expense.kind !== "payment")
    .map((expense) => ({
      amount: costOf(expense, scope === "everyone" ? null : me.id),
      category: placeOf(expense, group.categories).category,
      month: expense.date.slice(0, 7),
    }));
  const sum = (rows: typeof costs) => rows.reduce((all, row) => all + row.amount, 0);

  const months = lastMonths(costs.at(-1)?.month ?? today().slice(0, 7)).map((month) => ({
    amount: sum(costs.filter((row) => row.month === month)),
    month,
  }));
  const shown = picked ? costs.filter((row) => row.month === picked) : costs;
  const all = [...Map.groupBy(shown, (row) => row.category)]
    .map(([category, rows]) => ({ amount: sum(rows), category }))
    .toSorted((a, b) => b.amount - a.amount);
  const categories = all.filter(({ amount }) => amount > 0);
  const spent = categories.reduce((total, { amount }) => total + amount, 0);
  // More came back than was spent, for example for something bought in an earlier month.
  const refunded = all.filter(({ amount }) => amount < 0);

  return (
    <Page narrow>
      <BackBar leave={leave} title="Spending" />
      <BudgetBar />
      {costs.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <Sipping className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>Add an expense to see where the money goes.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div>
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
            <p className="@container min-w-60 flex-1">
              <FitAmount size={3.5}>{money(sum(shown))}</FitAmount>
            </p>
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
            <h2 className="text-xl font-semibold tracking-tight">By category</h2>
            {categories.length === 0 ? (
              <p className="py-4 text-muted-foreground">Nothing spent this month.</p>
            ) : (
              <ul
                className="mt-4 flex flex-col overflow-hidden rounded-[2rem]"
                // Each band has room for its text, and 16rem are shared out by what was spent.
                style={{
                  minHeight: `${categories.length * 3.5 + Math.min(categories.length * 4, 16)}rem`,
                }}
              >
                {categories.map(({ amount, category }) => {
                  const { color, icon = "", label } = lookOfMain(category);
                  const share = amount / spent;
                  const isBig = share > BIG_SHARE;
                  return (
                    <li
                      className={cn(
                        "flex justify-between gap-x-3 px-5 tone",
                        isBig ? "flex-col py-4" : "items-center",
                      )}
                      key={category}
                      style={{ "--tone": color, flex: `${amount} 0 3.5rem` } as CSSProperties}
                    >
                      <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                        <CategoryIcon className="size-5 shrink-0" name={icon} />
                        <span className="truncate">{label}</span>
                        <span className={cn("font-normal tabular-nums", isBig && "ml-auto")}>
                          {percent.format(share)}
                        </span>
                      </span>
                      {isBig ? (
                        <span className="@container">
                          <FitAmount size={3.5}>{money(amount)}</FitAmount>
                        </span>
                      ) : (
                        <span className="type-display text-xl tabular-nums">{money(amount)}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {refunded.length > 0 ? (
              <p className="mt-3 text-muted-foreground tabular-nums">
                Got back:{" "}
                {refunded
                  .map(({ amount, category }) => `${lookOfMain(category).label} ${money(-amount)}`)
                  .join(", ")}
              </p>
            ) : null}
          </section>
          <Link
            className={buttonVariants({
              className: "mt-8 w-full",
              size: "lg",
              variant: "secondary",
            })}
            search={(now) => ({ ...now, open: "recap" })}
            to="."
          >
            <ShareNetworkIcon data-icon="inline-start" weight="bold" />
            Share a recap
          </Link>
        </>
      )}
    </Page>
  );
}
