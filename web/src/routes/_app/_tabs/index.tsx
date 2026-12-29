import { PlusIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { BalanceHero } from "@/components/balance-hero";
import { BalanceText } from "@/components/balance-text";
import NoContent from "@/components/cats/no-content";
import Sleeping from "@/components/cats/sleeping";
import { EntityAvatar } from "@/components/entity-avatar";
import { Page, PageTitle } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money/format";
import { groupTitle, useStoreStatus, useSummaries, type GroupSummary } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/")({ component: Home });

/** What this person is up or down in each currency, the most used currency first. */
const totalsOf = (summaries: GroupSummary[]) => {
  const totals = new Map<string, { amount: number; groups: number }>();
  for (const { balances, group, me } of summaries) {
    const total = totals.get(group.currency) ?? { amount: 0, groups: 0 };
    total.amount += balances[me.id] ?? 0;
    total.groups += 1;
    totals.set(group.currency, total);
  }
  return [...totals]
    .map(([currency, total]) => ({ currency, ...total }))
    .toSorted((a, b) => Number(b.amount !== 0) - Number(a.amount !== 0) || b.groups - a.groups);
};

function Home() {
  const summaries = useSummaries();
  const { loaded, online } = useStoreStatus();
  const groups = summaries.filter(({ group }) => !group.direct);

  if (summaries.length === 0) {
    if (!loaded && online) {
      return (
        <main className="grid min-h-[60dvh] place-items-center">
          <Spinner className="size-6" />
        </main>
      );
    }
    return loaded ? <Welcome /> : <NothingSaved />;
  }

  const [main, ...others] = totalsOf(summaries);
  return (
    <Page>
      <PageTitle title="Home">
        <Link className={buttonVariants({ variant: "secondary" })} to="/groups/new">
          <PlusIcon data-icon="inline-start" weight="bold" />
          New group
        </Link>
      </PageTitle>

      <div className="mt-5">
        {main ? <BalanceHero balance={main.amount} currency={main.currency} /> : null}
        {others.some(({ amount }) => amount !== 0) ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {others
              .filter(({ amount }) => amount !== 0)
              .map(({ amount, currency }) => (
                <li
                  className="rounded-full bg-card px-4 py-2 text-sm font-medium tabular-nums"
                  key={currency}
                >
                  {amount > 0 ? "You’re owed " : "You owe "}
                  <span className="font-semibold">{formatMoney(Math.abs(amount), currency)}</span>
                </li>
              ))}
          </ul>
        ) : null}
      </div>

      <h2 className="mt-8 text-lg font-semibold tracking-tight">Groups</h2>
      {groups.length > 0 ? (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((summary) => (
            <GroupCard key={summary.group.id} summary={summary} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted-foreground">
          Trips, flats, dinners: make a group for people you share with often.
        </p>
      )}
    </Page>
  );
}

const GroupCard = ({ summary }: { summary: GroupSummary }) => {
  const { balances, group, me, members } = summary;
  const balance = balances[me.id] ?? 0;
  const people = [...members.values()].filter((member) => member.leftAt === null).length;
  return (
    <li>
      <Item render={<Link params={{ groupId: group.id }} to="/groups/$groupId" />} variant="muted">
        <ItemMedia>
          <EntityAvatar className="size-12" id={group.id} kind="group" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{groupTitle(summary)}</ItemTitle>
          <ItemDescription>{people === 1 ? "Only you" : `${people} people`}</ItemDescription>
        </ItemContent>
        <BalanceText amount={balance} currency={group.currency} />
      </Item>
    </li>
  );
};

const Welcome = () => (
  <main className="flex min-h-[85dvh]">
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <NoContent className="h-48 text-forest dark:text-lime" />
        </EmptyMedia>
        <EmptyTitle>
          <h1 className="type-display text-5xl sm:text-6xl">No bills yet</h1>
        </EmptyTitle>
        <EmptyDescription>
          Start a group for a trip or a flat, or keep a running tab with one friend.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex flex-wrap justify-center gap-3">
          <Link className={buttonVariants({ size: "lg" })} to="/groups/new">
            New group
          </Link>
          <Link
            className={buttonVariants({ size: "lg", variant: "secondary" })}
            search={{ friend: true }}
            to="/groups/new"
          >
            Add a friend
          </Link>
        </div>
      </EmptyContent>
    </Empty>
  </main>
);

const NothingSaved = () => (
  <main className="flex min-h-[85dvh]">
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <Sleeping className="h-44 text-forest dark:text-lime" />
        </EmptyMedia>
        <EmptyTitle>
          <h1 className="type-display text-5xl">You’re offline</h1>
        </EmptyTitle>
        <EmptyDescription>
          Nothing is saved on this device yet. Your groups appear once you connect.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  </main>
);
