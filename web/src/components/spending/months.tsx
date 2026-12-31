import { barY, defineChart, ruleY, stack } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import { useMemo, type CSSProperties } from "react";

import Cool from "@/components/cats/cool";
import Grimacing from "@/components/cats/grimacing";
import { Chart, Legend } from "@/components/chart";
import { formatMoney } from "@/lib/money/format";
import { showMonth, showShortMonth } from "@/lib/show-date";
import { lastMonths, monthParts, sum, usualMonth, type Cost } from "@/lib/spending";
import { cn } from "@/lib/utils";

const HEIGHT = 272;
/** Room for the cat on the highest column. */
const TOP = 56;
const PADDING = 0.16;

/** Each month as a pile of its categories, with Billi on the picked one. A tap picks another. */
export const MonthsChart = ({
  costs,
  currency,
  onPick,
  picked,
}: {
  costs: Cost[];
  currency: string;
  onPick: (month: string | null) => void;
  picked: string | null;
}) => {
  const { definition, months, series, tops, usual, yOf } = useMemo(() => {
    const first = costs.reduce((least, { month }) => (month < least ? month : least), "9999-12");
    const all = lastMonths(first);
    const cut = monthParts(costs, all);
    const bySeries = new Map(cut.series.map((one) => [one.key, one]));
    // The biggest on top, so that Billi wears its color, and Other at the bottom.
    const order = cut.series.map(({ key }) => key).toReversed();
    const piles = all.map((month) => {
      const own = cut.parts.filter((part) => part.month === month);
      const up = own.filter(({ amount }) => amount > 0);
      const last = up.toSorted((a, b) => order.indexOf(a.key) - order.indexOf(b.key)).at(-1);
      return {
        amount: sum(up),
        below: sum(own) - sum(up),
        color: bySeries.get(last?.key ?? "")?.color,
        month,
      };
    });
    const typical = usualMonth(costs);
    const most = Math.max(typical ?? 0, ...piles.map(({ amount }) => amount), 1);
    // More came back in some month than was spent on that.
    const least = Math.min(0, ...piles.map(({ below }) => below));
    const money = (amount: number) => formatMoney(amount, currency);
    return {
      definition: defineChart({
        focus: "group-x",
        focusRing: false,
        guides: false,
        margin: { bottom: 0, left: 0, right: 0, top: TOP },
        marks: [
          barY(cut.parts, {
            fill: ({ key }) => bySeries.get(key)?.color ?? "",
            key: ({ key, month }) => `${month} ${key}`,
            layout: stack({ order }),
            maxThickness: 52,
            radius: 7,
            // The gap between two blocks.
            stroke: "var(--background)",
            strokeWidth: 3,
            x: "month",
            y: "amount",
            z: "key",
          }),
          // What came back hangs below this.
          ...(least < 0 ? [ruleY([0], { stroke: "var(--foreground)", strokeWidth: 2 })] : []),
          ...(typical === null
            ? []
            : [
                ruleY([typical], {
                  stroke: "var(--foreground)",
                  strokeDasharray: "1 7",
                  strokeOpacity: 1,
                  strokeWidth: 2.5,
                }),
              ]),
        ],
        maxFocusDistance: Number.POSITIVE_INFINITY,
        scales: {
          // Not a function, which would order the months by the data and drop empty ones.
          x: { scale: scaleBand<string>().domain(all).padding(PADDING) },
          y: { scale: scaleLinear().domain([least, most]) },
        },
        svgAnimation: { duration: 250, easing: "ease-out" },
        tooltip: {
          anchor: "group-center",
          content: (points) => ({
            rows: [
              ...points
                .toSorted((a, b) => b.datum.amount - a.datum.amount)
                .map(({ datum }) => ({
                  color: bySeries.get(datum.key)?.color,
                  label: bySeries.get(datum.key)?.label ?? "",
                  value: money(datum.amount),
                })),
              { label: "All", value: money(sum(points.map(({ datum }) => datum))) },
            ],
            title: showMonth(`${points[0]?.datum.month}-01`),
          }),
          sticky: false,
          use: tooltip,
        },
      }),
      months: all,
      series: cut.series,
      tops: piles,
      usual: typical,
      yOf: (amount: number) => TOP + ((most - amount) / (most - least)) * (HEIGHT - TOP),
    };
  }, [costs, currency]);

  /** The middle of a column, the way the band scale places it. */
  const leftOf = (at: number) => `${((at + (1 + PADDING) / 2) / (months.length + PADDING)) * 100}%`;
  // Without a picked month, Billi is on the most expensive one.
  const seat = tops.reduce(
    (best, one, at) =>
      one.month === picked || (!picked && one.amount > tops[best]!.amount) ? at : best,
    0,
  );
  const { amount, color, month } = tops[seat]!;
  const Cat = usual !== null && amount > usual ? Grimacing : Cool;

  return (
    <div>
      <div className="relative">
        <Chart
          ariaDescription="The period list above has the same amounts."
          ariaLabel="Spending by month and category"
          className="cursor-pointer"
          definition={definition}
          height={HEIGHT}
          onSelect={(point) => {
            const next = point?.datum.month;
            if (next) onPick(next === picked ? null : next);
          }}
        />
        {amount > 0 && (!picked || month === picked) ? (
          <span
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-forest transition-[left,top] duration-250 motion-reduce:transition-none"
            style={{ "--fur": color, left: leftOf(seat), top: yOf(amount) + 3 } as CSSProperties}
          >
            <Cat className="h-11" />
          </span>
        ) : null}
      </div>
      <div aria-hidden="true" className="relative mt-2 h-7 text-xs font-medium">
        {months.map((one, at) => (
          <span
            className={cn(
              "absolute flex h-7 min-w-7 -translate-x-1/2 items-center justify-center rounded-full px-1.5",
              one === picked ? "bg-foreground text-background" : "text-muted-foreground",
            )}
            key={one}
            style={{ left: leftOf(at) }}
          >
            {showShortMonth(one, months.length)}
          </span>
        ))}
      </div>
      <Legend
        items={[
          ...series,
          ...(usual === null
            ? []
            : [
                {
                  color: "currentColor",
                  isDashed: true,
                  key: "usual",
                  label: `Usual month, ${formatMoney(usual, currency)}`,
                },
              ]),
        ]}
      />
    </div>
  );
};
