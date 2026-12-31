import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type CSSProperties } from "react";

import type { View } from "@/api/view";
import Waving from "@/components/cats/waving";
import { DeadLink } from "@/components/dead-link";
import { EntityAvatar } from "@/components/entity-avatar";
import { CategoryCircle } from "@/components/expense-row";
import { FitAmount } from "@/components/fit-amount";
import { ListHeading, PosterPage } from "@/components/page";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Loader } from "@/components/ui/loader";
import { ApiFailure, api, describeError } from "@/lib/api";
import { formatMoney } from "@/lib/money/format";
import { showDay } from "@/lib/show-date";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/view/$token")({
  component: ViewOnly,
  head: () => ({ meta: [{ content: "noindex", name: "robots" }] }),
});

/** A group for people without an account, who got its view-only link. */
function ViewOnly() {
  const { token } = Route.useParams();
  const [view, setView] = useState<View>();
  const [failure, setFailure] = useState<unknown>();

  useEffect(() => {
    api<View>("GET", `view/${encodeURIComponent(token)}`).then(setView, setFailure);
  }, [token]);

  if (failure instanceof ApiFailure && failure.status === 404) {
    return (
      <DeadLink
        description="The group’s owner turned it off, or the group is gone."
        title="This link is off"
      />
    );
  }
  if (!view) {
    return (
      <main className="grid min-h-dvh place-items-center px-6">
        {failure ? (
          <Alert variant="destructive">
            <AlertTitle>{describeError(failure)}</AlertTitle>
          </Alert>
        ) : (
          <Loader />
        )}
      </main>
    );
  }

  const { currency, debts, expenses, hidden, name, people, spent, tone } = view;
  const money = (amount: number) => formatMoney(amount, currency);
  const nameOf = (at: number | undefined) => people[at ?? -1]?.name ?? "Someone";
  const present = people.filter((person) => !person.hasLeft || person.balance !== 0);
  const describe = ({ amount, currency: own, kind, paidBy }: View["expenses"][number]) => {
    const who = paidBy.length === 1 ? nameOf(paidBy[0]) : `${paidBy.length} people`;
    if (kind === "payment") return "Payment";
    return kind === "refund" ? `${who} got ${formatMoney(amount, own)} back` : `${who} paid`;
  };

  return (
    <div style={{ "--tone": tone } as CSSProperties}>
      <PosterPage
        className="tone"
        poster={
          <header className="@container pt-6">
            <p>View only</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight break-words">{name}</h1>
            <p className="mt-8 text-lg font-semibold">Spent together</p>
            <FitAmount className="mt-3" size={7}>
              {money(spent)}
            </FitAmount>
          </header>
        }
      >
        <div className="grid gap-x-12 gap-y-8 pb-10 lg:grid-cols-[1fr_20rem]">
          <div className="flex flex-col gap-8 lg:col-start-2 lg:row-start-1">
            <section>
              <h2 className="mb-2 text-xl font-semibold tracking-tight">Balances</h2>
              <ul>
                {present.map((person) => (
                  <li className="flex min-h-14 items-center gap-3" key={people.indexOf(person)}>
                    <EntityAvatar
                      className="size-10"
                      id={`${people.indexOf(person)}${person.name}`}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">{person.name}</span>
                    <span className="text-right">
                      {person.balance === 0 ? (
                        <span className="text-muted-foreground">settled</span>
                      ) : (
                        <>
                          <span
                            className={cn(
                              "block font-semibold tabular-nums",
                              person.balance > 0 ? "text-positive" : "text-destructive",
                            )}
                          >
                            {money(Math.abs(person.balance))}
                          </span>
                          <span className="block text-sm text-muted-foreground">
                            {person.balance > 0 ? "gets back" : "owes"}
                          </span>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            {debts.length > 0 ? (
              <section>
                <h2 className="mb-3 text-xl font-semibold tracking-tight">Who pays whom</h2>
                <ul className="flex flex-col gap-2">
                  {debts.map(({ amount, from, to }) => (
                    <li
                      className="flex items-center gap-3 rounded-3xl bg-card p-4"
                      key={`${from}-${to}`}
                    >
                      <span className="min-w-0 flex-1 break-words">
                        <strong className="font-semibold">{nameOf(from)}</strong> pays{" "}
                        <strong className="font-semibold">{nameOf(to)}</strong>
                      </span>
                      <span className="font-semibold tabular-nums">{money(amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section className="flex items-center gap-4 rounded-[2rem] bg-lime p-5 text-forest">
              <div className="flex-1">
                <p className="mb-3 font-semibold text-balance">Split your own trips and bills.</p>
                <Link
                  className={cn(buttonVariants(), "bg-forest text-lime hover:bg-forest/90")}
                  to="/"
                >
                  Get Billicious
                </Link>
              </div>
              <Waving className="h-24 shrink-0" />
            </section>
          </div>

          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            {[...Map.groupBy(expenses, (row) => row.date)].map(([day, rows]) => (
              <section className="mb-6" key={day}>
                <ListHeading>{showDay(day)}</ListHeading>
                <ul className="mt-1">
                  {rows.map((row, at) => (
                    // Rows have no id here, and the list never changes while it is shown.
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={at}>
                      <Item className="px-0" size="sm">
                        <ItemMedia>
                          <CategoryCircle
                            category={row.category}
                            payment={row.kind === "payment"}
                          />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle>
                            {row.kind === "payment"
                              ? `${nameOf(row.paidBy[0])} paid ${nameOf(row.to[0])}`
                              : row.title}
                          </ItemTitle>
                          <ItemDescription>{describe(row)}</ItemDescription>
                        </ItemContent>
                        <span className="shrink-0 text-base font-semibold tabular-nums">
                          {formatMoney(row.amount, row.currency)}
                        </span>
                      </Item>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {expenses.length === 0 ? (
              <p className="text-muted-foreground">Nothing here yet.</p>
            ) : null}
            {hidden > 0 ? <p className="text-muted-foreground">And {hidden} older ones.</p> : null}
          </div>
        </div>
      </PosterPage>
    </div>
  );
}
