import { PlusIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { BalanceText } from "@/components/balance-text";
import NoContent from "@/components/cats/no-content";
import { EntityAvatar } from "@/components/entity-avatar";
import { Page, PageTitle } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { groupTitle, useSummaries, type GroupSummary } from "@/lib/store/hooks";
import type { Member } from "@/lib/store/store";

export const Route = createFileRoute("/_app/_tabs/friends")({ component: Friends });

interface Friend {
  /** What is open between the two of you, group by group. */
  open: { amount: number; summary: GroupSummary }[];
  person: Member;
}

/** Everyone this person shares a group with. Someone who has joined is one friend across groups. */
const friendsOf = (summaries: GroupSummary[]) => {
  const friends = new Map<string, Friend>();
  for (const summary of summaries) {
    const { debts, me, members } = summary;
    for (const person of members.values()) {
      if (person.id === me.id) continue;
      const amount = debts.reduce(
        (all, debt) =>
          debt.from === person.id && debt.to === me.id
            ? all + debt.amount
            : debt.from === me.id && debt.to === person.id
              ? all - debt.amount
              : all,
        0,
      );
      if (person.leftAt !== null && amount === 0) continue;
      const key = person.userId ?? person.id;
      const friend = friends.get(key) ?? { open: [], person };
      if (amount !== 0 || summary.group.direct) friend.open.push({ amount, summary });
      friends.set(key, friend);
    }
  }
  return [...friends.values()].toSorted(
    (a, b) => b.open.length - a.open.length || a.person.name.localeCompare(b.person.name),
  );
};

function Friends() {
  const friends = friendsOf(useSummaries());
  return (
    <Page>
      <PageTitle title="Friends">
        <Link
          className={buttonVariants({ variant: "secondary" })}
          search={{ friend: true }}
          to="/groups/new"
        >
          <PlusIcon data-icon="inline-start" weight="bold" />
          Add a friend
        </Link>
      </PageTitle>
      {friends.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <NoContent className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>
              People you share expenses with show up here, with what’s open between you.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="mt-5 grid items-start gap-3 sm:grid-cols-2">
          {friends.map(({ open, person }) => (
            <li className="rounded-3xl bg-card p-2" key={person.userId ?? person.id}>
              <div className="flex items-center gap-4 p-2">
                <EntityAvatar
                  className="size-11"
                  id={person.userId ?? person.id}
                  image={person.image}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{person.name}</p>
                  {open.length === 0 ? (
                    <p className="text-sm text-muted-foreground">All settled</p>
                  ) : null}
                </div>
              </div>
              {open.map(({ amount, summary }) => (
                <Link
                  className="flex min-h-12 items-center gap-3 rounded-2xl px-2 py-1.5 text-sm outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                  key={summary.group.id}
                  params={{ groupId: summary.group.id }}
                  to="/groups/$groupId"
                >
                  <EntityAvatar className="mx-1.5 size-8" id={summary.group.id} kind="group" />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {summary.group.direct ? "Just the two of you" : groupTitle(summary)}
                  </span>
                  <BalanceText amount={amount} currency={summary.group.currency} />
                </Link>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
