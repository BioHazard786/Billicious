import { useId } from "react";

import Cool from "@/components/cats/cool";
import Grimacing from "@/components/cats/grimacing";
import Sleeping from "@/components/cats/sleeping";
import { useBudget } from "@/hooks/use-budget";

const RADIUS = 52;
/** Three quarters of a circle, open at the bottom like a speedometer. */
const LENGTH = 2 * Math.PI * RADIUS * 0.75;
const STRIPE = 6;

/** How much of the budget is gone, and what Billi thinks of it. */
export const BudgetRing = () => {
  const id = useId();
  const budget = useBudget();
  if (!budget) return null;
  const used = budget.spent / budget.amount;
  const Cat = used < 0.5 ? Sleeping : used < 0.8 ? Cool : Grimacing;
  const arc = {
    cx: 60,
    cy: 60,
    fill: "none",
    r: RADIUS,
    strokeLinecap: "round" as const,
    strokeWidth: 12,
    transform: "rotate(135 60 60)",
  };

  return (
    <div className="mt-8 flex items-center gap-5 rounded-3xl bg-card p-5">
      {/* The words beside it say the same. */}
      <div aria-hidden="true" className="relative size-32 shrink-0 text-forest dark:text-lime">
        <svg className="size-full" viewBox="0 0 120 120">
          <defs>
            <pattern
              height={STRIPE}
              id={id}
              patternTransform="rotate(45)"
              patternUnits="userSpaceOnUse"
              width={STRIPE}
            >
              <rect className="fill-lime" height={STRIPE} width={STRIPE} />
              <rect className="fill-forest/20" height={STRIPE} width={STRIPE / 2} />
            </pattern>
          </defs>
          <circle
            {...arc}
            className="stroke-background"
            strokeDasharray={`${LENGTH} ${2 * Math.PI * RADIUS}`}
          />
          {used > 0 ? (
            <circle
              {...arc}
              stroke={`url(#${id})`}
              strokeDasharray={`${Math.min(used, 1) * LENGTH} ${2 * Math.PI * RADIUS}`}
            />
          ) : null}
        </svg>
        <Cat className="absolute top-1/2 left-1/2 h-16 -translate-1/2" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{budget.left}</p>
        <p className="mt-1 text-muted-foreground tabular-nums">{budget.text}</p>
      </div>
    </div>
  );
};
