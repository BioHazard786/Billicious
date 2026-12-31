import { ChatCircleIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { CategoryCircle } from "@/components/category-circle";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { lookOf, type OwnCategory } from "@/lib/categories";
import { formatMoney } from "@/lib/money/format";
import { swapRefund } from "@/lib/money/split";
import { shareOf } from "@/lib/store/hooks";
import type { Expense, Member } from "@/lib/store/store";
import { cn } from "@/lib/utils";

export type People = Map<string, Member>;

export const nameIn = (members: People, id: string, meId: string, you = "You") =>
  id === meId ? you : (members.get(id)?.name ?? "Someone");

export const payersOf = (expense: Pick<Expense, "paid">, members: People, meId: string) => {
  const payers = Object.keys(expense.paid).filter((id) => expense.paid[id]);
  return payers.length === 1 && payers[0]
    ? nameIn(members, payers[0], meId)
    : `${payers.length} people`;
};

export const ExpenseRow = ({
  expense,
  groupCurrency,
  meId,
  members,
  own,
  second,
  side,
}: {
  expense: Expense;
  groupCurrency: string;
  meId: string;
  members: People;
  /** The categories its group made. */
  own: OwnCategory[];
  /** Replaces the usual second line. */
  second?: string;
  /** Replaces the balance on the right, with an amount in the group's currency. */
  side?: { amount: number; label: string };
}) => {
  const isPayment = expense.kind === "payment";
  const net = shareOf(expense, meId);
  const isRefund = expense.kind === "refund";
  const payer = payersOf(swapRefund(expense), members, meId);
  const receiver = nameIn(members, Object.keys(expense.owed)[0] ?? "", meId, "you");
  const total = formatMoney(expense.amount, expense.currency);

  return (
    <Item
      className="-mx-2 w-auto"
      render={
        // Over whichever page the row is on.
        <Link search={(now) => ({ ...now, expense: expense.id })} to="." />
      }
      size="sm"
    >
      <ItemMedia>
        <CategoryCircle look={lookOf(expense, own)} payment={isPayment} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          {isPayment ? `${payer} paid ${receiver}` : expense.title}
          {expense.comments.length > 0 ? (
            <span className="ml-1.5 inline-flex shrink-0 items-center gap-1 text-sm font-normal text-muted-foreground">
              <ChatCircleIcon aria-label="Comments:" /> {expense.comments.length}
            </span>
          ) : null}
        </ItemTitle>
        <ItemDescription className={second ? "line-clamp-none" : "line-clamp-1"}>
          {second ??
            (isPayment
              ? "Payment"
              : isRefund
                ? `${payer} got ${total} back`
                : `${payer} paid ${total}`)}
        </ItemDescription>
      </ItemContent>
      <span className="shrink-0 text-right text-base tabular-nums">
        {side ? (
          <>
            <span className="block font-semibold">{formatMoney(side.amount, groupCurrency)}</span>
            <span className="block text-sm text-muted-foreground">{side.label}</span>
          </>
        ) : isPayment ? (
          <span className="font-semibold">{total}</span>
        ) : (
          <>
            {net === 0 ? null : (
              <span className={cn("block font-semibold", net > 0 && "text-positive")}>
                {formatMoney(Math.abs(net), groupCurrency)}
              </span>
            )}
            <span className="block text-sm text-muted-foreground">
              {net === 0
                ? "not involved"
                : isRefund
                  ? net > 0
                    ? "you get back"
                    : "you owe"
                  : net > 0
                    ? "you lent"
                    : "you borrowed"}
            </span>
          </>
        )}
      </span>
    </Item>
  );
};
