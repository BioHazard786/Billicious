import { PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Link, Navigate, createFileRoute, useNavigate } from "@tanstack/react-router";

import { ConfirmButton } from "@/components/confirm-button";
import { EntityAvatar } from "@/components/entity-avatar";
import { CategoryCircle, nameIn } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { Page, TopBar } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORIES, type Category } from "@/lib/categories";
import { formatMoney } from "@/lib/money/format";
import type { Amounts } from "@/lib/money/split";
import { showDate, showTime } from "@/lib/show-date";
import { deleteExpense } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/expenses/$expenseId/")({
  component: ExpenseDetail,
});

function ExpenseDetail() {
  const store = useStore();
  const navigate = useNavigate();
  const { expenseId, groupId } = Route.useParams();
  const { expenses, group, me, members } = useCurrentGroup();
  const expense = expenses.find((row) => row.id === expenseId);
  const params = { groupId };
  if (!expense) return <Navigate params={params} replace to="/groups/$groupId" />;

  const isPayment = expense.kind === "payment";
  const money = (amount: number) => formatMoney(amount, expense.currency);
  const by = (userId: string) => {
    const member = [...members.values()].find((person) => person.userId === userId);
    return member ? nameIn(members, member.id, me.id, "you") : "someone";
  };

  const remove = async () => {
    await deleteExpense(store, expense);
    await navigate({ params, replace: true, to: "/groups/$groupId" });
  };

  const listPeople = (title: string, amounts: Amounts) => (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">{title}</h2>
      <ul className="rounded-3xl bg-card px-4 py-2">
        {Object.entries(amounts)
          .filter(([, amount]) => amount > 0)
          .map(([id, amount]) => (
            <li className="flex items-center gap-3 py-2" key={id}>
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
    <Page narrow>
      <TopBar back={{ params, to: "/groups/$groupId" }}>
        {isPayment ? null : (
          <Link
            className={buttonVariants({ variant: "secondary" })}
            params={{ expenseId, groupId }}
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
          onConfirm={remove}
          size="icon"
          title={isPayment ? "Delete this payment?" : `Delete “${expense.title}”?`}
          variant="destructive"
        >
          <TrashIcon weight="bold" />
        </ConfirmButton>
      </TopBar>

      <header className="mt-6 flex items-start gap-4">
        <CategoryCircle category={expense.category} className="size-14" payment={isPayment} />
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight break-words">{expense.title}</h1>
          <p className="text-sm text-muted-foreground">
            {isPayment ? "" : `${CATEGORIES[expense.category as Category]?.label ?? "General"}, `}
            {showDate(expense.date)}
          </p>
        </div>
      </header>
      <p className="mt-6 type-display text-6xl break-words tabular-nums">{money(expense.amount)}</p>
      {expense.currency === group.currency ? null : (
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">
          Counted as {formatMoney(expense.groupAmount, group.currency)}
        </p>
      )}
      {expense.notes ? <p className="mt-4 whitespace-pre-line">{expense.notes}</p> : null}

      {listPeople("Paid by", expense.paid)}
      {listPeople(isPayment ? "Received by" : "Split between", expense.owed)}
      {expense.items?.length ? (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">Items</h2>
          <ul className="rounded-3xl bg-card px-4 py-2">
            {expense.items.map((item, index) => (
              // Items have no id, and this list never changes while it is shown.
              // eslint-disable-next-line react/no-array-index-key
              <li className="flex gap-3 py-2" key={index}>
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

      <p className="mt-6 text-sm text-muted-foreground">
        Added by {by(expense.createdBy)}, {showTime(expense.createdAt)}
        {expense.updatedAt === expense.createdAt
          ? ""
          : `. Changed by ${by(expense.updatedBy)}, ${showTime(expense.updatedAt)}`}
      </p>
    </Page>
  );
}
