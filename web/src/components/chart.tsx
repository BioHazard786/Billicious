import { Chart as TanStackChart, type ChartProps } from "@tanstack/charts/react";
import type { ChartValue } from "@tanstack/charts";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Every chart: our text, our tooltip, and the width of whatever it is in. */
export const Chart = <TDatum, X extends ChartValue, Y extends ChartValue>({
  className,
  ...props
}: ChartProps<TDatum, X, Y>) => (
  <TanStackChart className={cn("chart w-full", className)} initialWidth={358} {...props} />
);

/** Which color is what, in words. */
export const Legend = ({
  items,
}: {
  items: { color: string; isDashed?: boolean; key: string; label: string }[];
}) => (
  <ul aria-hidden="true" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
    {items.map(({ color, isDashed, key, label }) => (
      <li className="flex items-center gap-1.5" key={key}>
        <span
          className={isDashed ? "w-4 border-t-2 border-dashed" : "size-3 rounded-sm"}
          style={isDashed ? { borderColor: color } : { backgroundColor: color }}
        />
        {label}
      </li>
    ))}
  </ul>
);

/** The same facts for whoever can't see the drawing. */
export const ChartTable = ({ caption, rows }: { caption: string; rows: [string, ReactNode][] }) => (
  <table className="sr-only">
    <caption>{caption}</caption>
    <tbody>
      {rows.map(([name, value]) => (
        <tr key={name}>
          <th scope="row">{name}</th>
          <td>{value}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

/** Amounts along the side of a chart: ₹12.5K. */
export const shortMoney = (currency: string, digits: number) => {
  const format = new Intl.NumberFormat(undefined, {
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
    notation: "compact",
    style: "currency",
  });
  return (units: number) => format.format(units / 10 ** digits);
};
