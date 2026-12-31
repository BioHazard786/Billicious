import { defineChart, lineY, ruleY } from "@tanstack/charts";
import { crosshair } from "@tanstack/charts/crosshair";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import { useMemo } from "react";

import { Chart, ChartTable, Legend, shortMoney } from "@/components/chart";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { showMonthName } from "@/lib/show-date";
import type { paceOf } from "@/lib/spending";

/** This month's running total against last month's, so it shows early when it goes too fast. */
export const PaceChart = ({
  budget,
  currency,
  pace,
}: {
  /** For a month, when it is the same people's money as the lines. */
  budget?: number;
  currency: string;
  pace: NonNullable<ReturnType<typeof paceOf>>;
}) => {
  const money = (amount: number) => formatMoney(amount, currency);
  const [now, before] = [pace.month, pace.last].map((month) => showMonthName(month));

  const definition = useMemo(() => {
    const show = (amount: number) => formatMoney(amount, currency);
    const points = [
      ...pace.before.map((point) => ({ ...point, line: "before" })),
      ...pace.now.map((point) => ({ ...point, line: "now" })),
    ];
    return defineChart({
      focus: "group-x",
      marks: [
        ...(budget
          ? [
              ruleY([budget], {
                stroke: "var(--destructive)",
                strokeOpacity: 1,
                strokeWidth: 1.5,
              }),
            ]
          : []),
        lineY(
          points.filter(({ line }) => line === "before"),
          {
            id: "before",
            stroke: "var(--muted-foreground)",
            strokeDasharray: "2 5",
            strokeWidth: 2,
            x: "day",
            y: "amount",
          },
        ),
        lineY(
          points.filter(({ line }) => line === "now"),
          { id: "now", stroke: "var(--chart-1)", strokeWidth: 3, x: "day", y: "amount" },
        ),
        crosshair({ x: true, y: false }),
      ],
      maxFocusDistance: Number.POSITIVE_INFINITY,
      scales: {
        x: {
          axis: { line: false, ticks: { size: 0, values: [1, 8, 15, 22, 29] } },
          scale: scaleLinear().domain([1, 31]),
        },
        y: {
          axis: {
            line: false,
            ticks: { count: 4, format: shortMoney(currency, currencyDigits(currency)), size: 0 },
          },
          grid: true,
          nice: true,
          // From zero, or a slow month would look like a steep one.
          scale: scaleLinear().domain([
            0,
            Math.max(budget ?? 0, ...points.map(({ amount }) => amount), 1),
          ]),
        },
      },
      svgAnimation: { duration: 250, easing: "ease-out" },
      tooltip: {
        content: (focused) => ({
          rows: focused.map(({ datum }) => ({
            color: datum.line === "now" ? "var(--chart-1)" : "var(--muted-foreground)",
            label: showMonthName(datum.line === "now" ? pace.month : pace.last),
            value: show(datum.amount),
          })),
          title: `By day ${focused[0]?.datum.day}`,
        }),
        sticky: false,
        use: tooltip,
      },
    });
  }, [budget, currency, pace]);

  return (
    <div>
      <Chart
        ariaLabel={`Running total of ${now} and ${before}`}
        definition={definition}
        height={200}
      />
      <Legend
        items={[
          { color: "var(--chart-1)", key: "now", label: now ?? "" },
          { color: "var(--muted-foreground)", isDashed: true, key: "before", label: before ?? "" },
          ...(budget
            ? [{ color: "var(--destructive)", key: "budget", label: `Budget, ${money(budget)}` }]
            : []),
        ]}
      />
      <ChartTable
        caption="Running totals"
        rows={[
          [`${now}, by day ${pace.now.length}`, money(pace.now.at(-1)?.amount ?? 0)],
          [
            `${before}, by day ${pace.now.length}`,
            money((pace.before[pace.now.length - 1] ?? pace.before.at(-1))?.amount ?? 0),
          ],
          [`${before}, in all`, money(pace.before.at(-1)?.amount ?? 0)],
        ]}
      />
    </div>
  );
};
