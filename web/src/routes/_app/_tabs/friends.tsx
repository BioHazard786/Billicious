import { PlusIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { BalanceText } from "@/components/balance-text";
import Waving from "@/components/cats/waving";
import { EntityAvatar } from "@/components/entity-avatar";
import { ListHeading, Page, PageTitle } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { groupTitle, useSummaries, type GroupSummary } from "@/lib/store/hooks";
import type { Member } from "@/lib/store/store";

import { cn } from "@/lib/utils";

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

/** One balance with one person. It opens the group it is in. */
const FriendRow = ({ entry, person }: { entry?: Friend["open"][number]; person: Member }) => {
  const summary = entry?.summary;
  return (
    <li>
      <Item
        className="-mx-2 w-auto"
        render={
          summary ? (
            <Link params={{ groupId: summary.group.id }} to="/groups/$groupId" />
          ) : undefined
        }
        size="sm"
      >
        <ItemMedia>
          <EntityAvatar className="size-12" id={person.userId ?? person.id} image={person.image} />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{person.name}</ItemTitle>
          {summary ? (
            <ItemDescription className="line-clamp-1">
              {summary.group.direct ? "Just the two of you" : groupTitle(summary)}
            </ItemDescription>
          ) : null}
        </ItemContent>
        {entry?.amount ? (
          <BalanceText amount={entry.amount} currency={entry.summary.group.currency} />
        ) : null}
      </Item>
    </li>
  );
};

function Friends() {
  const friends = friendsOf(useSummaries());
  const open = friends.flatMap(({ open: groups, person }) =>
    groups
      .filter(({ amount }) => amount !== 0)
      .map((entry) => (
        <FriendRow entry={entry} key={person.id + entry.summary.group.id} person={person} />
      )),
  );
  const settled = friends
    .filter((friend) => friend.open.every(({ amount }) => amount === 0))
    .map(({ open: [entry], person }) => (
      <FriendRow entry={entry} key={person.id} person={person} />
    ));
  return (
    <Page>
      <PageTitle title="Friends">
        <Link
          aria-label="Add a friend"
          className={cn(buttonVariants({ variant: "secondary" }), "max-sm:size-10 max-sm:p-0")}
          search={{ open: "friend" }}
          to="."
        >
          <PlusIcon weight="bold" />
          <span className="max-sm:hidden">Add a friend</span>
        </Link>
      </PageTitle>
      {friends.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <Waving className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>
              People you share expenses with show up here, with what’s open between you.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        [
          { rows: open, title: "Open" },
          { rows: settled, title: "All settled" },
        ].map(({ rows, title }) =>
          rows.length === 0 ? null : (
            <section className="mt-6" key={title}>
              <ListHeading>{title}</ListHeading>
              <ul className="mt-1">{rows}</ul>
            </section>
          ),
        )
      )}
    </Page>
  );
}
