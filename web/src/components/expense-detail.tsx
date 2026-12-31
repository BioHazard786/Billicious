import { PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { offerUndo } from "@/components/deleted-expenses";
import { EntityAvatar } from "@/components/entity-avatar";
import { ExpenseComments } from "@/components/expense-comments";
import { ExpenseHistory } from "@/components/expense-history";
import { ExpensePhoto } from "@/components/expense-photo";
import { CategoryCircle } from "@/components/category-circle";
import { nameIn } from "@/components/expense-row";
import { FitAmount } from "@/components/fit-amount";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar, useClose } from "@/components/overlay";
import { ListHeading } from "@/components/page";
import { Receipt } from "@/components/receipt";
import { buttonVariants } from "@/components/ui/button";
import { lookOf, placeName } from "@/lib/categories";
import { formatMoney } from "@/lib/money/format";
import { swapRefund, type Amounts } from "@/lib/money/split";
import { showDay } from "@/lib/show-date";
import { readySnap } from "@/lib/snap";
import { deleteExpense } from "@/lib/store/actions";
import { cn } from "@/lib/utils";
import { shareOf, useStore } from "@/lib/store/hooks";

/** One expense or payment on its receipt. */
export const ExpenseDetail = ({ id }: { id: string }) => {
  const store = useStore();
  const close = useClose();
  const { expenses, group, me, members } = useCurrentGroup();
  const latest = expenses.find((row) => row.id === id);
  // Stays readable while it slides away after being deleted, here or by someone else.
  const [expense, setExpense] = useState(latest);
  if (latest && latest !== expense) setExpense(latest);
  const isGone = !latest;
  const receipt = useRef<HTMLDivElement>(null);
  const snap = useRef<ReturnType<typeof readySnap>>(undefined);
  useEffect(() => {
    if (isGone) close();
    // `close` is new on every render, and once is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGone]);
  if (!expense) return null;

  const isPayment = expense.kind === "payment";
  const isRefund = expense.kind === "refund";
  const { owed, paid } = swapRefund(expense);
  const money = (amount: number) => formatMoney(amount, expense.currency);

  const net = isPayment ? 0 : shareOf(expense, me.id);

  const listPeople = (title: string, amounts: Amounts) => (
    <section className="border-t border-dashed border-input/60 py-4">
      <h2 className="mb-1 text-sm text-muted-foreground">{title}</h2>
      <ul>
        {Object.entries(amounts)
          .filter(([, amount]) => amount > 0)
          .map(([id, amount]) => (
            <li className="flex items-center gap-3 py-1.5" key={id}>
              <EntityAvatar
                className="size-9"
                id={members.get(id)?.userId ?? id}
                image={members.get(id)?.image}
              />
              <span className="min-w-0 flex-1 truncate font-medium">
                {nameIn(members, id, me.id)}
              </span>
              <span className="font-semibold tabular-nums">{money(amount)}</span>
            </li>
          ))}
      </ul>
    </section>
  );

  return (
    <>
      <OverlayBar title={isPayment ? "Payment" : isRefund ? "Refund" : "Expense"}>
        {isPayment ? null : (
          <Link
            className={buttonVariants({ variant: "secondary" })}
            params={{ expenseId: id, groupId: group.id }}
            to="/groups/$groupId/expenses/$expenseId/edit"
          >
            <PencilSimpleIcon data-icon="inline-start" weight="bold" />
            Edit
          </Link>
        )}
        <ConfirmButton
          action="Delete"
          aria-label="Delete"
          description="It disappears for everyone in the group, and balances change with it."
          // Now, because on phones the question squeezes the receipt.
          onClick={() => {
            if (receipt.current) snap.current = readySnap(receipt.current);
          }}
          onConfirm={async () => {
            await deleteExpense(store, expense);
            // Only for show: without it the receipt just slides away.
            snap.current?.then((turnToDust) => turnToDust()).catch(() => {});
            offerUndo(store, expense);
          }}
          size="icon"
          title={isPayment ? "Delete this payment?" : `Delete “${expense.title}”?`}
          variant="destructive"
        >
          <TrashIcon weight="bold" />
        </ConfirmButton>
      </OverlayBar>
      <div className="px-5 pb-8">
        <Receipt ref={receipt}>
          <header className="@container flex flex-col items-center pt-3 pb-7 text-center">
            <CategoryCircle
              className="size-16"
              look={lookOf(expense, group.categories)}
              payment={isPayment}
            />
            <h3 className="mt-4 max-w-full text-lg font-semibold tracking-tight break-words">
              {expense.title}
            </h3>
            <FitAmount className="mt-3" size={3.5}>
              {money(expense.amount)}
            </FitAmount>
            {expense.currency === group.currency ? null : (
              <p className="text-sm text-muted-foreground tabular-nums">
                Counted as {formatMoney(expense.groupAmount, group.currency)}
              </p>
            )}
            {net === 0 ? null : (
              <p className={cn("mt-3 font-medium tabular-nums", net > 0 && "text-positive")}>
                You {isRefund ? (net > 0 ? "get back" : "owe") : net > 0 ? "lent" : "borrowed"}{" "}
                {formatMoney(Math.abs(net), group.currency)}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-2 text-sm font-medium *:rounded-full *:border *:border-input/50 *:px-3.5 *:py-1.5">
              <span>{showDay(expense.date)}</span>
              {isPayment ? null : <span>{placeName(expense, group.categories)}</span>}
            </div>
          </header>
          {listPeople(isRefund ? "Money went to" : "Paid by", paid)}
          {listPeople(isPayment ? "Received by" : "Split between", owed)}
          {expense.items?.length ? (
            <section className="border-t border-dashed border-input/60 py-4">
              <h2 className="mb-1 text-sm text-muted-foreground">Items</h2>
              <ul>
                {expense.items.map((item, index) => (
                  // Items have no id, and this list never changes while it is shown.
                  // eslint-disable-next-line react/no-array-index-key
                  <li className="flex gap-3 py-1.5" key={index}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {item.members.map((id) => nameIn(members, id, me.id)).join(", ")}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{money(item.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </Receipt>
        {expense.notes ? (
          <section className="mt-8">
            <ListHeading>Notes</ListHeading>
            <p className="mt-4 whitespace-pre-line">{expense.notes}</p>
          </section>
        ) : null}
        <ExpensePhoto expense={expense} />
        <ExpenseComments expense={expense} />
        <ExpenseHistory expense={expense} />
      </div>
    </>
  );
};
