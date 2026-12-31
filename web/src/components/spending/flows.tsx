import { defineChart, link, text } from "@tanstack/charts";
import { sankeyDiagram } from "@tanstack/charts/network/sankey";
import { useMemo } from "react";

import { Chart, ChartTable } from "@/components/chart";
import { nameIn, type People } from "@/components/expense-row";
import { formatMoney } from "@/lib/money/format";
import type { flowsOf } from "@/lib/spending";

/** Ribbons from whoever paid to what they paid for, as wide as the amount. */
export const FlowsChart = ({
  currency,
  flows,
  meId,
  members,
  series,
}: ReturnType<typeof flowsOf> & { currency: string; meId: string; members: People }) => {
  const money = (amount: number) => formatMoney(amount, currency);
  const labels = new Map(series.map(({ key, label }) => [key, label]));
  const payers = [...new Set(flows.map(({ from }) => from))];

  const definition = useMemo(() => {
    const colors = new Map(series.map(({ color, key }) => [key, color]));
    const nodes = [
      ...[...new Set(flows.map(({ from }) => from))].map((id) => ({
        color: "var(--foreground)",
        id: `from ${id}`,
        isPayer: true,
        label: nameIn(members, id, meId),
      })),
      ...series.map(({ color, key, label }) => ({ color, id: `to ${key}`, isPayer: false, label })),
    ];
    return defineChart({
      guides: false,
      margin: 0,
      marks: [
        sankeyDiagram({
          align: "left",
          inset: { bottom: 8, left: 2, right: 2, top: 20 },
          links: flows,
          marks: ({ links, nodes: placed }) =>
            [
              link(links, {
                key: "key",
                lineCap: "butt",
                stroke: ({ data }) => colors.get(data.to) ?? "",
                strokeOpacity: 0.55,
                strokeWidth: ({ width }) => Math.max(1, width),
                x1: "x1",
                x2: "x2",
                y1: "y1",
                y2: "y2",
              }),
              // The bar of each person and category. A `rect` can't have a color per item.
              link(placed, {
                key: "key",
                lineCap: "butt",
                stroke: ({ data }) => data.color,
                strokeOpacity: 1,
                strokeWidth: ({ x0, x1 }) => x1 - x0,
                x1: ({ x0, x1 }) => (x0 + x1) / 2,
                x2: ({ x0, x1 }) => (x0 + x1) / 2,
                y1: "y0",
                y2: "y1",
              }),
              text(placed, {
                anchor: ({ data }) => (data.isPayer ? "start" : "end"),
                fill: "var(--foreground)",
                fontSize: 13,
                fontWeight: 600,
                key: "key",
                text: ({ data }) => data.label,
                x: ({ data, x0, x1 }) => (data.isPayer ? x0 : x1),
                y: ({ y0 }) => y0 - 8,
              }),
            ] as const,
          nodeKey: "id",
          nodePadding: 28,
          nodes,
          nodeWidth: 10,
          source: ({ from }) => `from ${from}`,
          target: ({ to }) => `to ${to}`,
          value: "amount",
        }),
      ],
      scales: { x: null, y: null },
    });
  }, [flows, meId, members, series]);

  return (
    <div>
      <Chart
        ariaLabel="Who paid for what"
        definition={definition}
        height={Math.max(260, Math.max(payers.length, series.length) * 58)}
        tabIndex={-1}
      />
      <ChartTable
        caption="Who paid for what"
        rows={flows.map(({ amount, from, to }) => [
          `${nameIn(members, from, meId)}, ${labels.get(to)}`,
          money(amount),
        ])}
      />
    </div>
  );
};
