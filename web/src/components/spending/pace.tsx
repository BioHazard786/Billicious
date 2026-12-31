import { areaY, defineChart, dot, lineY, ruleY } from "@tanstack/charts";
import { crosshair } from "@tanstack/charts/crosshair";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import { useId, useMemo } from "react";

import { CardCat } from "@/components/card-cat";
import Grimacing from "@/components/cats/grimacing";
import Thrilled from "@/components/cats/thrilled";
import { Chart, ChartTable, Legend, LineLabel } from "@/components/chart";
import { FitAmount } from "@/components/fit-amount";
import { formatMoney } from "@/lib/money/format";
import { showMonthName } from "@/lib/show-date";
import type { paceOf } from "@/lib/spending";

const HEIGHT = 180;
/** Room for the thick line and its dot. */
const EDGE = 10;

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
  const stripes = useId();
  const money = (amount: number) => formatMoney(amount, currency);
  const [now, before] = [pace.month, pace.last].map((month) => showMonthName(month));
  const spent = pace.now.at(-1)?.amount ?? 0;
  const spentBefore = (pace.before[pace.now.length - 1] ?? pace.before.at(-1))?.amount ?? 0;
  const difference = spent - spentBefore;
  const most = Math.max(
    budget ?? 0,
    ...[...pace.before, ...pace.now].map(({ amount }) => amount),
    1,
  );

  const definition = useMemo(() => {
    const lineOf = (line: "before" | "fill" | "now", points: typeof pace.now) =>
      points.map((point) => ({ ...point, line }));
    const today = lineOf("now", pace.now);
    return defineChart({
      focus: "group-x",
      focusRing: false,
      guides: false,
      margin: EDGE,
      marks: [
        areaY(lineOf("fill", pace.now), {
          fill: `url(#${stripes})`,
          fillOpacity: 1,
          id: "fill",
          x: "day",
          y: "amount",
        }),
        ...(budget
          ? [ruleY([budget], { stroke: "currentColor", strokeOpacity: 1, strokeWidth: 2 })]
          : []),
        lineY(lineOf("before", pace.before), {
          id: "before",
          stroke: "currentColor",
          strokeDasharray: "1 7",
          strokeWidth: 3,
          x: "day",
          y: "amount",
        }),
        lineY(today, { id: "now", stroke: "currentColor", strokeWidth: 6, x: "day", y: "amount" }),
        dot(lineOf("fill", pace.now.slice(-1)), {
          fill: "var(--surface)",
          id: "today",
          r: 7,
          stroke: "currentColor",
          strokeWidth: 5,
          x: "day",
          y: "amount",
        }),
        crosshair({ x: true, y: false }),
      ],
      maxFocusDistance: Number.POSITIVE_INFINITY,
      scales: {
        x: { scale: scaleLinear().domain([1, Math.max(31, pace.before.length)]) },
        // From zero, or a slow month would look like a steep one.
        y: { scale: scaleLinear().domain([0, most]) },
      },
      svgAnimation: { duration: 250, easing: "ease-out" },
      tooltip: {
        // From the day, because the line and the stripes under it count as one point.
        content: (focused) => {
          const day = focused[0]?.datum.day ?? 1;
          const rows = [pace.now, pace.before].flatMap((points, at) => {
            const point = points[day - 1];
            return point
              ? {
                  label: showMonthName(at === 0 ? pace.month : pace.last),
                  value: formatMoney(point.amount, currency),
                }
              : [];
          });
          return { rows, title: `By day ${day}` };
        },
        sticky: false,
        use: tooltip,
      },
    });
  }, [budget, currency, most, pace, stripes]);

  return (
    <div className="relative mt-16 rounded-[2rem] tone p-5">
      <CardCat cat={difference > 0 ? Grimacing : Thrilled} className="h-16" />
      <p className="font-semibold">
        {difference === 0
          ? `The same as ${before} by now`
          : `${difference > 0 ? "More" : "Less"} than ${before} by now`}
      </p>
      <p className="@container mt-3">
        <FitAmount size={3.5}>{money(Math.abs(difference))}</FitAmount>
      </p>
      <svg aria-hidden="true" className="absolute size-0">
        <pattern
          height="8"
          id={stripes}
          patternTransform="rotate(45)"
          patternUnits="userSpaceOnUse"
          width="8"
        >
          <rect fill="currentColor" height="8" opacity="0.22" width="3" />
        </pattern>
      </svg>
      <div className="relative -mx-2.5 mt-4">
        <Chart
          ariaLabel={`Running total of ${now} and ${before}`}
          definition={definition}
          height={HEIGHT}
        />
        {budget ? (
          <LineLabel top={EDGE + ((most - budget) / most) * (HEIGHT - 2 * EDGE)}>
            Budget {money(budget)}
          </LineLabel>
        ) : null}
      </div>
      <Legend
        items={[
          { color: "currentColor", key: "now", label: `${now}, ${money(spent)}` },
          {
            color: "currentColor",
            isDashed: true,
            key: "before",
            label: `${before}, ${money(spentBefore)} by now`,
          },
        ]}
      />
      <ChartTable
        caption="Running totals"
        rows={[
          [`${now}, by day ${pace.now.length}`, money(spent)],
          [`${before}, by day ${pace.now.length}`, money(spentBefore)],
          [`${before}, in all`, money(pace.before.at(-1)?.amount ?? 0)],
        ]}
      />
    </div>
  );
};
