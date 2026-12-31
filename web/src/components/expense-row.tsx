import { ChatCircleIcon, HandCoinsIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { CATEGORIES, type Category } from "@/lib/categories";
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

export const CategoryCircle = ({
  category,
  className,
  payment,
}: {
  category: string;
  className?: string;
  payment?: boolean;
}) => {
  const { color, icon } = CATEGORIES[category as Category] ?? CATEGORIES.general;
  const Icon = payment ? HandCoinsIcon : icon;
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-full text-forest [&_svg]:size-1/2",
        payment && "bg-lime",
        className,
      )}
      style={payment ? undefined : { backgroundColor: color }}
    >
      <Icon />
    </span>
  );
};

export const ExpenseRow = ({
  expense,
  groupCurrency,
  meId,
  members,
  second,
}: {
  expense: Expense;
  groupCurrency: string;
  meId: string;
  members: People;
  /** Replaces the usual second line. */
  second?: string;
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
        <CategoryCircle category={expense.category} payment={isPayment} />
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
        {isPayment ? (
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
