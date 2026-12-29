import { HandCoinsIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { CATEGORIES, type Category } from "@/lib/categories";
import { formatMoney } from "@/lib/money/format";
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
        "flex size-11 shrink-0 items-center justify-center rounded-full text-forest [&_svg]:size-1/2",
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
  const payer = payersOf(expense, members, meId);
  const receiver = nameIn(members, Object.keys(expense.owed)[0] ?? "", meId, "you");
  const total = formatMoney(expense.amount, expense.currency);

  return (
    <Link
      className="-mx-2 flex items-center gap-4 rounded-2xl px-2 py-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      params={{ expenseId: expense.id, groupId: expense.groupId }}
      to="/groups/$groupId/expenses/$expenseId"
    >
      <CategoryCircle category={expense.category} payment={isPayment} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {isPayment ? `${payer} paid ${receiver}` : expense.title}
        </span>
        <span
          className={cn(
            "text-sm text-muted-foreground",
            second ? "line-clamp-2" : "block truncate",
          )}
        >
          {second ?? (isPayment ? "Payment" : `${payer} paid ${total}`)}
        </span>
      </span>
      <span className="shrink-0 text-right tabular-nums">
        {isPayment ? (
          <span className="font-semibold">{total}</span>
        ) : (
          <>
            {net === 0 ? null : (
              <span
                className={cn(
                  "block font-semibold",
                  net > 0 ? "text-positive" : "text-destructive",
                )}
              >
                {formatMoney(Math.abs(net), groupCurrency)}
              </span>
            )}
            <span className="block text-sm text-muted-foreground">
              {net > 0 ? "you lent" : net < 0 ? "you borrowed" : "not involved"}
            </span>
          </>
        )}
      </span>
    </Link>
  );
};
