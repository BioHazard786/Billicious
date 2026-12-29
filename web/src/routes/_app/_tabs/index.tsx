import { PlusIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { ActivityList } from "@/components/activity-list";
import { BalanceHero } from "@/components/balance-hero";
import NoContent from "@/components/cats/no-content";
import Sleeping from "@/components/cats/sleeping";
import { FitAmount } from "@/components/fit-amount";
import { GroupFaces } from "@/components/group-faces";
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
import { Item } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/utils";
import { groupTitle, useStoreStatus, useSummaries, type GroupSummary } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/")({ component: Home });

const RECENT = 5;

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

      <h2 className="mt-8 text-xl font-semibold tracking-tight">Groups</h2>
      {groups.length > 0 ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {groups.map((summary) => (
            <GroupCard key={summary.group.id} summary={summary} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted-foreground">
          Trips, flats, dinners: make a group for people you share with often.
        </p>
      )}

      {summaries.some(({ used }) => used) ? (
        <section className="mt-10">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Recent</h2>
            <Link className={cn(buttonVariants({ variant: "link" }), "h-auto p-0")} to="/activity">
              See all
            </Link>
          </div>
          <ActivityList limit={RECENT} />
        </section>
      ) : null}
    </Page>
  );
}

/** A tile like a bank balance: whose it is on top, what it comes to at the bottom. */
const GroupCard = ({ summary }: { summary: GroupSummary }) => {
  const { balances, group, me, members } = summary;
  const balance = balances[me.id] ?? 0;
  const people = [...members.values()].filter((member) => member.leftAt === null).length;
  const amount = balance === 0 ? "Settled" : formatMoney(Math.abs(balance), group.currency);
  return (
    <li className="min-w-0">
      <Item
        className="h-full min-h-44 flex-col flex-nowrap items-stretch justify-between"
        render={<Link params={{ groupId: group.id }} to="/groups/$groupId" />}
        variant="muted"
      >
        <span className="flex flex-col items-start gap-2.5">
          <GroupFaces group={group} me={me} members={members} />
          <span className="w-full min-w-0">
            <span className="block truncate text-base font-semibold">{groupTitle(summary)}</span>
            <span className="block text-muted-foreground">
              {people === 1 ? "Only you" : `${people} people`}
            </span>
          </span>
        </span>
        <span className="@container">
          {balance === 0 ? null : (
            <span className="mb-1 block text-muted-foreground">
              {balance > 0 ? "You’re owed" : "You owe"}
            </span>
          )}
          <FitAmount
            className={
              balance > 0
                ? "text-positive"
                : balance < 0
                  ? "text-destructive"
                  : "text-muted-foreground"
            }
            size={1.625}
          >
            {amount}
          </FitAmount>
        </span>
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
