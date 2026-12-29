import Cash from "@/components/cats/cash";
import Party from "@/components/cats/party";
import Thinking from "@/components/cats/thinking";
import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/utils";

/** The balance and the cat's opinion of it. Positive means others owe the reader. */
export const BalanceHero = ({ balance, currency }: { balance: number; currency: string }) => {
  const [label, Cat] =
    balance > 0
      ? (["You’re owed", Cash] as const)
      : balance < 0
        ? (["You owe", Thinking] as const)
        : (["Nobody owes anything", Party] as const);

  const amount = balance === 0 ? "All\nsettled" : formatMoney(Math.abs(balance), currency);
  const longest = Math.max(...amount.split("\n").map((line) => line.length));

  return (
    <section
      className={cn(
        "@container relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-[2rem] p-6 sm:min-h-52 sm:p-8",
        balance < 0 ? "bg-forest text-lime" : "bg-lime text-forest",
      )}
    >
      <Cat className="absolute right-0 bottom-0 -z-10 h-28 sm:h-44" />
      <p className="text-sm font-semibold">{label}</p>
      <p
        className="mt-2 type-display whitespace-pre-line tabular-nums"
        // Shrinks with the longest line, so an amount never breaks or runs into the cat.
        style={{ fontSize: `min(3.75rem, ${90 / longest}cqw)` }}
      >
        {amount}
      </p>
    </section>
  );
};
