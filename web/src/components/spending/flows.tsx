import { useState, type CSSProperties } from "react";

import { CategoryIcon } from "@/components/category-circle";
import { ChartTable } from "@/components/chart";
import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn, type People } from "@/components/expense-row";
import { formatMoney } from "@/lib/money/format";
import { layoutFlows, sum, type flowsOf } from "@/lib/spending";
import { cn } from "@/lib/utils";

/** Room for a face with a name, and for a category with an amount. */
const LEAST = { from: 68, to: 48 };

/** Ribbons from whoever paid to what they paid for. Tapping either end shows only its own. */
export const FlowsChart = ({
  currency,
  flows,
  meId,
  members,
  series,
}: ReturnType<typeof flowsOf> & { currency: string; meId: string; members: People }) => {
  const [open, setOpen] = useState<string | null>(null);
  const money = (amount: number) => formatMoney(amount, currency);
  const byKey = new Map(series.map((one) => [one.key, one]));
  const { height, payers, ribbons, things } = layoutFlows(flows, [...byKey.keys()], LEAST);
  const isOn = (flow: { from: string; to: string }) =>
    open === null || flow.from === open || flow.to === open;
  /** What an end has to do with the one that was tapped. */
  const amountOf = (end: "from" | "to", key: string) =>
    sum(flows.filter((flow) => flow[end] === key && isOn(flow)));
  const block = (key: string, amount: number) => ({
    "aria-pressed": open === key,
    onClick: () => setOpen(open === key ? null : key),
    className: cn(
      "absolute inset-x-0 overflow-hidden rounded-2xl outline-none transition-opacity duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring/60",
      amount === 0 && "opacity-30",
    ),
    type: "button" as const,
  });

  return (
    <div>
      <div className="flex" style={{ height }}>
        <div className="relative w-22 shrink-0 sm:w-28">
          {payers.map(({ height: tall, key, top }) => {
            const member = members.get(key);
            const amount = amountOf("from", key);
            const { className, ...rest } = block(key, amount);
            return (
              <button
                {...rest}
                className={cn(
                  className,
                  "flex flex-col items-center justify-center gap-1 tone-flip",
                )}
                key={key}
                style={{ height: tall, top }}
              >
                <EntityAvatar className="size-8" id={member?.userId ?? key} image={member?.image} />
                <span className="max-w-full truncate px-2 text-xs font-semibold">
                  {nameIn(members, key, meId)}
                </span>
                <span className="sr-only">, paid {money(amount)}</span>
              </button>
            );
          })}
        </div>
        {/* Stretched to whatever room is left between the blocks. */}
        <svg
          aria-hidden="true"
          className="min-w-0 flex-1"
          preserveAspectRatio="none"
          viewBox={`0 0 100 ${height}`}
        >
          {ribbons.map(({ from, to, width, y1, y2 }) => (
            <path
              className={cn(
                "tone fill-(--surface) stroke-(--surface) transition-opacity duration-150",
                isOn({ from, to }) ? "opacity-80" : "opacity-10",
              )}
              d={`M0 ${y1}C50 ${y1} 50 ${y2} 100 ${y2}V${y2 + width}C50 ${y2 + width} 50 ${y1 + width} 0 ${y1 + width}Z`}
              key={`${from} ${to}`}
              style={{ "--tone": byKey.get(to)?.color } as CSSProperties}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className="relative w-34 shrink-0 sm:w-48">
          {things.map(({ height: tall, key, top }) => {
            const { color, icon, label } = byKey.get(key)!;
            const amount = amountOf("to", key);
            const { className, ...rest } = block(key, amount);
            return (
              <button
                {...rest}
                className={cn(className, "flex flex-col justify-center gap-1 px-3 text-left tone")}
                key={key}
                style={{ "--tone": color, height: tall, top } as CSSProperties}
              >
                <span className="flex max-w-full items-center gap-1.5 text-xs font-semibold">
                  {icon ? <CategoryIcon className="size-4 shrink-0" name={icon} /> : null}
                  <span className="truncate">{label}</span>
                </span>
                <span className="type-display text-base tabular-nums">{money(amount)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <ChartTable
        caption="Who paid for what"
        rows={flows.map(({ amount, from, to }) => [
          `${nameIn(members, from, meId)}, ${byKey.get(to)?.label}`,
          money(amount),
        ])}
      />
    </div>
  );
};
