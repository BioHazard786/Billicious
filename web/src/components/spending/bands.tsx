import { CaretDownIcon } from "@phosphor-icons/react";
import { Fragment, useState, type CSSProperties, type ReactNode } from "react";

import { CategoryCircle, CategoryIcon } from "@/components/category-circle";
import { FitAmount } from "@/components/fit-amount";
import { formatMoney } from "@/lib/money/format";
import { sum, totalsBy, type Cost } from "@/lib/spending";
import { cn } from "@/lib/utils";

/** From here a band is tall enough for its amount to go big. */
const BIG_SHARE = 0.25;

const percent = new Intl.NumberFormat(undefined, { style: "percent" });

/** The parts of one category, each with a line as long as its share. Tapping one lists its expenses. */
const Parts = ({
  costs,
  money,
  showCosts,
}: {
  costs: Cost[];
  money: (amount: number) => string;
  showCosts: (costs: Cost[]) => ReactNode;
}) => {
  const [open, setOpen] = useState<string | null>(null);
  const parts = totalsBy(costs, ({ sub }) => sub);
  const most = Math.max(...parts.map(({ amount }) => amount), 1);
  return (
    <ul className="px-4 py-2">
      {parts.map(({ amount, costs: own, key }) => {
        const { look, main } = own[0]!;
        return (
          <li key={key}>
            <button
              aria-expanded={open === key}
              className="flex w-full items-center gap-3 rounded-2xl py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setOpen(open === key ? null : key)}
              type="button"
            >
              <CategoryCircle className="size-10" look={look} />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-3">
                  <span className="truncate font-medium">
                    {key || parts.length === 1 ? look.label : `Other ${main.label}`}
                  </span>
                  <span className="font-medium tabular-nums">{money(amount)}</span>
                </span>
                <span className="mt-1.5 block h-1.5 rounded-full bg-background">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      backgroundColor: main.color,
                      width: `${Math.max(0, amount / most) * 100}%`,
                    }}
                  />
                </span>
              </span>
            </button>
            {open === key ? <div className="pb-3">{showCosts(own)}</div> : null}
          </li>
        );
      })}
    </ul>
  );
};

/** One block cut into the main categories, each as tall as its share. Tapping one opens it. */
export const CategoryBands = ({
  costs,
  currency,
  showCosts,
}: {
  costs: Cost[];
  currency: string;
  showCosts: (costs: Cost[]) => ReactNode;
}) => {
  const [open, setOpen] = useState<string | null>(null);
  const money = (amount: number) => formatMoney(amount, currency);
  const all = totalsBy(costs, ({ category }) => category);
  const categories = all.filter(({ amount }) => amount > 0);
  const spent = sum(categories);
  // More came back than was spent, for example for something bought in an earlier month.
  const refunded = all.filter(({ amount }) => amount < 0);
  // Each band has room for its text, and these rem are shared out by what was spent.
  const extra = Math.min(categories.length * 4, 16);

  return (
    <>
      {categories.length === 0 ? (
        <p className="text-muted-foreground">Nothing spent this month.</p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-[2rem]">
          {categories.map(({ amount, costs: own, key }) => {
            const { color, icon = "", label } = own[0]!.main;
            const share = amount / spent;
            const isBig = share > BIG_SHARE;
            const isOpen = open === key;
            return (
              <Fragment key={key}>
                <li
                  className="flex tone"
                  style={
                    { "--tone": color, minHeight: `${3.5 + share * extra}rem` } as CSSProperties
                  }
                >
                  <button
                    aria-expanded={isOpen}
                    className={cn(
                      "flex w-full justify-between gap-x-3 px-5 text-left outline-none focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-current",
                      isBig ? "flex-col gap-y-3 py-4" : "items-center",
                    )}
                    onClick={() => setOpen(isOpen ? null : key)}
                    type="button"
                  >
                    <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                      <CategoryIcon className="size-5 shrink-0" name={icon} />
                      <span className="truncate">{label}</span>
                      <span className={cn("font-normal tabular-nums", isBig && "ml-auto")}>
                        {percent.format(share)}
                      </span>
                      <CaretDownIcon
                        aria-hidden="true"
                        className={cn("size-3.5 shrink-0", isOpen && "rotate-180")}
                        weight="bold"
                      />
                    </span>
                    {isBig ? (
                      <span className="@container">
                        <FitAmount size={3.5}>{money(amount)}</FitAmount>
                      </span>
                    ) : (
                      <span className="type-display text-xl tabular-nums">{money(amount)}</span>
                    )}
                  </button>
                </li>
                {isOpen ? (
                  <li className="bg-card">
                    <Parts costs={own} money={money} showCosts={showCosts} />
                  </li>
                ) : null}
              </Fragment>
            );
          })}
        </ul>
      )}
      {refunded.length > 0 ? (
        <p className="mt-3 text-muted-foreground tabular-nums">
          Got back:{" "}
          {refunded
            .map(({ amount, costs: own }) => `${own[0]!.main.label} ${money(-amount)}`)
            .join(", ")}
        </p>
      ) : null}
    </>
  );
};
