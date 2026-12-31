import { useId } from "react";

import Cool from "@/components/cats/cool";
import Grimacing from "@/components/cats/grimacing";
import Sleeping from "@/components/cats/sleeping";
import { FitAmount } from "@/components/fit-amount";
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
    strokeWidth: 14,
    transform: "rotate(135 60 60)",
  };

  return (
    <div className="mt-8 flex items-center gap-5 rounded-[2rem] bg-forest p-5 text-lime">
      {/* The words beside it say the same. */}
      <div aria-hidden="true" className="relative size-36 shrink-0">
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
            className="stroke-lime/20"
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
      <div className="min-w-0 flex-1">
        <p className="@container">
          <FitAmount size={2.25}>{budget.left}</FitAmount>
        </p>
        <p className="mt-2.5 font-medium tabular-nums">{budget.text}</p>
      </div>
    </div>
  );
};
