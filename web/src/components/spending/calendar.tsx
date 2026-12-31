import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { formatMoney } from "@/lib/money/format";
import { WEEKDAYS, showDay } from "@/lib/show-date";
import { calendarOf, type Cost } from "@/lib/spending";
import { cn } from "@/lib/utils";

const STEPS: Record<string, number> = { ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7 };

/** From here a bubble is behind all of its number, so it can take the strong color. */
const BIG = 0.75;
/** The smallest bubble still shows around its number. */
const LEAST = 0.45;

/** A bubble a day, bigger for more. Slide over them to compare, tap one to see what was bought. */
export const DaysCalendar = ({
  costs,
  currency,
  month,
  showCosts,
}: {
  costs: Cost[];
  currency: string;
  month: string;
  showCosts: (costs: Cost[]) => ReactNode;
}) => {
  const [seen, setSeen] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const tiles = useRef<HTMLDivElement>(null);
  const days = calendarOf(costs, month);
  const highest = days.reduce((best, day, at) => (day.amount > days[best]!.amount ? at : best), 0);
  const at = seen ?? open ?? highest;
  const day = days[at]!;
  const opened = open === null ? null : days[open]!;
  // Monday first.
  const blanks = (new Date(`${month}-01`).getUTCDay() + 6) % 7;

  const describe = ({ amount, costs: own, date }: typeof day) =>
    `${showDay(date)}, ${own.length === 0 ? "nothing" : `${formatMoney(amount, currency)}, ${own.length} ${own.length === 1 ? "expense" : "expenses"}`}`;

  const slide = (event: PointerEvent) => {
    // A finger keeps sending events to the tile it started on.
    const tile = document.elementFromPoint(event.clientX, event.clientY);
    const index = tile instanceof HTMLElement ? tile.dataset.index : undefined;
    if (index !== undefined) setSeen(Number(index));
  };
  const move = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = tiles.current?.querySelector<HTMLElement>(`[data-index="${at + step}"]`);
    next?.focus();
  };

  return (
    <div>
      <p aria-hidden="true" className="mb-5">
        <span className="block type-display text-4xl tabular-nums">
          {formatMoney(day.amount, currency)}
        </span>
        <span className="mt-2 block text-muted-foreground tabular-nums">
          {showDay(day.date)}
          {day.costs.length === 0
            ? ""
            : `, ${day.costs.length} ${day.costs.length === 1 ? "expense" : "expenses"}`}
        </span>
      </p>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 pb-1.5">
        {WEEKDAYS.map(({ long, short }) => (
          <span className="text-center text-xs text-muted-foreground" key={long}>
            {short}
          </span>
        ))}
      </div>
      <div
        aria-label="Days"
        className="grid touch-pan-y grid-cols-7 gap-1"
        onBlur={() => setSeen(null)}
        onKeyDown={move}
        onPointerLeave={() => setSeen(null)}
        onPointerMove={slide}
        ref={tiles}
        role="group"
      >
        {days.map((one, index) => (
          <button
            aria-label={describe(one)}
            aria-pressed={index === open}
            className={cn(
              "relative isolate flex aspect-square items-center justify-center rounded-full text-sm font-semibold tabular-nums ring-foreground outline-none focus-visible:outline-3 focus-visible:outline-ring/60 aria-pressed:ring-2",
              one.size === 0 && "font-normal text-muted-foreground",
              index === seen && "ring-2",
            )}
            data-index={index}
            key={one.date}
            onClick={() => setOpen(index === open ? null : index)}
            onFocus={() => setSeen(index)}
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            // One stop for the Tab key. The arrow keys do the rest.
            tabIndex={index === (open ?? highest) ? 0 : -1}
            type="button"
          >
            {one.size > 0 ? (
              <span
                className={cn(
                  "pointer-events-none absolute inset-0 -z-1 m-auto rounded-full",
                  one.size > BIG ? "tone-flip" : "tone",
                )}
                style={{
                  height: `${(LEAST + one.size * (1 - LEAST)) * 100}%`,
                  width: `${(LEAST + one.size * (1 - LEAST)) * 100}%`,
                }}
              />
            ) : null}
            <span
              className={cn(
                "pointer-events-none",
                one.size > BIG && "text-(--tone) dark:text-forest",
              )}
            >
              {index + 1}
            </span>
          </button>
        ))}
      </div>
      {opened && opened.costs.length > 0 ? (
        <div className="mt-4">{showCosts(opened.costs)}</div>
      ) : null}
    </div>
  );
};
