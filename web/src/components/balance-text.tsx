import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/utils";

/** A balance with its meaning in words, for the right side of a list row. */
export const BalanceText = ({ amount, currency }: { amount: number; currency: string }) =>
  amount === 0 ? (
    <span className="shrink-0 text-sm text-muted-foreground">settled</span>
  ) : (
    <span className="shrink-0 text-right tabular-nums">
      <span
        className={cn("block font-semibold", amount > 0 ? "text-positive" : "text-destructive")}
      >
        {formatMoney(Math.abs(amount), currency)}
      </span>
      <span className="block text-sm text-muted-foreground">
        {amount > 0 ? "you’re owed" : "you owe"}
      </span>
    </span>
  );
