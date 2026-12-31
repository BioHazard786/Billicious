import { barY, defineChart, ruleY, stack } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import { useMemo } from "react";

import { Chart, Legend, shortMoney } from "@/components/chart";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { showMonth, showShortMonth } from "@/lib/show-date";
import { lastMonths, monthParts, sum, usualMonth, type Cost } from "@/lib/spending";

/** What each month cost, cut into categories. A tap picks a month, like the list above it does. */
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
  const { definition, legend } = useMemo(() => {
    const first = costs.reduce((least, { month }) => (month < least ? month : least), "9999-12");
    const months = lastMonths(first);
    const { parts, series } = monthParts(costs, months);
    const usual = usualMonth(costs);
    const bySeries = new Map(series.map((one) => [one.key, one]));
    const money = (amount: number) => formatMoney(amount, currency);
    const paint = ({ key, month }: (typeof parts)[number]) => {
      const { color = "" } = bySeries.get(key) ?? {};
      return picked && picked !== month
        ? `color-mix(in srgb, ${color} 30%, var(--background))`
        : color;
    };
    return {
      definition: defineChart({
        focus: "group-x",
        focusRing: false,
        marks: [
          barY(parts, {
            fill: paint,
            key: ({ key, month }) => `${month} ${key}`,
            layout: stack({ order: series.map(({ key }) => key) }),
            maxThickness: 28,
            radius: { end: 4 },
            // The gap between two colors, which can be close in lightness.
            stroke: "var(--background)",
            strokeWidth: 1.5,
            x: "month",
            y: "amount",
            z: "key",
          }),
          ...(usual === null
            ? []
            : [
                ruleY([usual], {
                  stroke: "var(--muted-foreground)",
                  strokeDasharray: "6 4",
                  strokeOpacity: 1,
                  strokeWidth: 1.5,
                }),
              ]),
        ],
        maxFocusDistance: Number.POSITIVE_INFINITY,
        scales: {
          x: {
            axis: {
              line: false,
              ticks: { format: (month: string) => showShortMonth(month, months.length), size: 0 },
            },
            // Not a function, which would order the months by the data and drop empty ones.
            scale: scaleBand<string>().domain(months).padding(0.2),
          },
          y: {
            axis: {
              line: false,
              ticks: { count: 4, format: shortMoney(currency, currencyDigits(currency)), size: 0 },
            },
            grid: true,
            nice: true,
            scale: scaleLinear,
          },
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
      legend: [
        ...series,
        ...(usual === null
          ? []
          : [
              {
                color: "var(--muted-foreground)",
                isDashed: true,
                key: "usual",
                label: `Usual month, ${money(usual)}`,
              },
            ]),
      ],
    };
  }, [costs, currency, picked]);

  return (
    <div>
      <Chart
        ariaDescription="The period list above has the same amounts."
        ariaLabel="Spending by month and category"
        className="cursor-pointer"
        definition={definition}
        height={224}
        onSelect={(point) => {
          const month = point?.datum.month;
          if (month) onPick(month === picked ? null : month);
        }}
      />
      <Legend items={legend} />
    </div>
  );
};
