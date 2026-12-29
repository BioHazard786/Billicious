import type { ReactNode } from "react";

import Cash from "@/components/cats/cash";
import Party from "@/components/cats/party";
import Thinking from "@/components/cats/thinking";
import { FitAmount } from "@/components/fit-amount";
import { formatMoney } from "@/lib/money/format";

/** The balance and the cat's opinion of it, on Home's poster. Positive means others owe the reader. */
export const BalanceHero = ({
  balance,
  children,
  currency,
}: {
  balance: number;
  /** What else there is to say, below the amount. */
  children?: ReactNode;
  currency: string;
}) => {
  const [label, Cat] =
    balance > 0
      ? (["You’re owed", Cash] as const)
      : balance < 0
        ? (["You owe", Thinking] as const)
        : (["Nobody owes anything", Party] as const);

  return (
    <>
      <h1 className="@container mt-8 lg:mr-80">
        <span className="block text-lg font-semibold">{label}</span>
        <FitAmount className="mt-3" size={8.5}>
          {balance === 0 ? "All settled" : formatMoney(Math.abs(balance), currency)}
        </FitAmount>
      </h1>
      {/* On phones the cat sits below the amount, on wide screens next to it. */}
      <div className="mt-5 min-h-28 pr-[48%] lg:min-h-20">{children}</div>
      <Cat className="absolute right-4 bottom-8 h-[min(9rem,36vw)] sm:right-6 lg:h-72" />
    </>
  );
};
