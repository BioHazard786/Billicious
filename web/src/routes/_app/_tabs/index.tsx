import { AtIcon, ChartBarIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";

import type { CSSProperties } from "react";

import { ActivityList } from "@/components/activity-list";
import { BalanceHero } from "@/components/balance-hero";
import { CardCat } from "@/components/card-cat";
import Cheering from "@/components/cats/cheering";
import Cool from "@/components/cats/cool";
import Grimacing from "@/components/cats/grimacing";
import Logo from "@/components/cats/logo";
import NoContent from "@/components/cats/no-content";
import Peeking from "@/components/cats/peeking";
import Resting from "@/components/cats/resting";
import Sleeping from "@/components/cats/sleeping";
import Waving from "@/components/cats/waving";
import { FitAmount } from "@/components/fit-amount";
import { GroupFaces } from "@/components/group-faces";
import { InviteCards } from "@/components/invite-cards";
import { PosterPage, SearchButton } from "@/components/page";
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
import { Loader } from "@/components/ui/loader";
import { useMySpending } from "@/hooks/use-my-spending";
import { today } from "@/lib/dates";
import { formatMoney } from "@/lib/money/format";
import { costOf } from "@/lib/money/split";
import { showMonthName } from "@/lib/show-date";
import { cn } from "@/lib/utils";
import {
  groupTitle,
  useMe,
  useStoreStatus,
  useTones,
  useSummaries,
  type GroupSummary,
} from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/")({ component: Home });

const RECENT = 5;

/** What this person is up or down in each currency, the most used currency first. */
const totalsOf = (summaries: GroupSummary[]) => {
  const totals = new Map<string, { amount: number; groups: number; open: GroupSummary[] }>();
  for (const summary of summaries) {
    const { balances, group, me } = summary;
    const total = totals.get(group.currency) ?? { amount: 0, groups: 0, open: [] };
    const balance = balances[me.id] ?? 0;
    total.amount += balance;
    if (balance !== 0) total.open.push(summary);
    total.groups += 1;
    totals.set(group.currency, total);
  }
  return [...totals]
    .map(([currency, total]) => ({ currency, ...total }))
    .toSorted((a, b) => Number(b.amount !== 0) - Number(a.amount !== 0) || b.groups - a.groups);
};

function Home() {
  const summaries = useSummaries();
  const tones = useTones();
  const { loaded, online } = useStoreStatus();
  const groups = summaries.filter(({ group }) => !group.direct);

  if (summaries.length === 0) {
    if (!loaded && online) {
      return (
        <main className="grid min-h-[60dvh] place-items-center">
          <Loader />
        </main>
      );
    }
    return loaded ? <Welcome /> : <NothingSaved />;
  }

  const [main, ...others] = totalsOf(summaries);
  const balance = main?.amount ?? 0;
  const open = others.filter(({ amount }) => amount !== 0);
  return (
    <PosterPage
      className={balance < 0 ? "bg-forest text-lime" : "bg-lime text-forest"}
      poster={
        <>
          <div className="flex min-h-10 items-center justify-end gap-2">
            <Logo className="mr-auto h-10 md:hidden" />
            <SearchButton />
          </div>
          <BalanceHero balance={balance} currency={main?.currency ?? ""}>
            {open.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {open.map((total) => (
                  <li key={total.currency}>
                    <OtherCurrency total={total} />
                  </li>
                ))}
              </ul>
            ) : null}
          </BalanceHero>
        </>
      }
    >
      <InviteCards />
      <PickUsername />
      <SpentThisMonth />
      <h2 className="text-xl font-semibold tracking-tight">Groups</h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {groups.map((summary) => (
          <GroupCard key={summary.group.id} summary={summary} tone={tones.get(summary.group.id)} />
        ))}
        <NewGroupCard isAlone={groups.length === 0} />
      </ul>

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
    </PosterPage>
  );
}

/** For accounts from before usernames, and from Google. */
const PickUsername = () => {
  const me = useMe();
  if (!me || me.username) return null;
  return (
    <Item
      className="mb-10 text-left"
      render={<Link search={{ open: "username" }} to="." />}
      variant="muted"
    >
      <ItemMedia>
        <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <AtIcon className="size-5" weight="bold" />
        </span>
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Pick your username</ItemTitle>
        <ItemDescription>Friends need it to invite you.</ItemDescription>
      </ItemContent>
    </Item>
  );
};

/** The way to the Spending page, which has no tab on phones. */
const SpentThisMonth = () => {
  const [main] = useMySpending();
  if (!main) return null;
  const month = today().slice(0, 7);
  const spent = main.groups
    .flatMap(({ expenses, me }) =>
      expenses.map((expense) =>
        expense.kind !== "payment" && expense.date.startsWith(month) ? costOf(expense, me.id) : 0,
      ),
    )
    .reduce((all, amount) => all + amount, 0);
  return (
    <Item className="mb-10" render={<Link to="/spending" />} variant="muted">
      <ItemMedia>
        <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <ChartBarIcon className="size-5" weight="bold" />
        </span>
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="tabular-nums">
          {spent > 0 ? `You spent ${formatMoney(spent, main.currency)}` : "Your spending"}
        </ItemTitle>
        <ItemDescription>
          {spent > 0 ? `In ${showMonthName(month)}, across all groups` : "Across all groups"}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
};

/** Money in another currency is not added to the big amount, so this says where it comes from. */
const OtherCurrency = ({ total }: { total: ReturnType<typeof totalsOf>[number] }) => {
  const [first, ...rest] = total.open;
  const className = "block rounded-3xl bg-current/10 px-4 py-2 text-sm font-medium";
  const text = (
    <>
      {total.amount > 0 ? "You’re also owed " : "You also owe "}
      <span className="font-semibold tabular-nums">
        {formatMoney(Math.abs(total.amount), total.currency)}
      </span>
      {first && rest.length === 0
        ? ` ${first.group.direct ? "with" : "in"} ${groupTitle(first)}`
        : ` in ${total.open.length} groups`}
    </>
  );
  return first && rest.length === 0 ? (
    <Link
      className={cn(
        className,
        "outline-none hover:bg-current/20 focus-visible:ring-2 focus-visible:ring-ring",
      )}
      params={{ groupId: first.group.id }}
      to="/groups/$groupId"
    >
      {text}
    </Link>
  ) : (
    <p className={className}>{text}</p>
  );
};

/** A block in the group's own color, with a cat on top that knows how you stand: owed, owing or settled. */
const GroupCard = ({ summary, tone }: { summary: GroupSummary; tone?: string }) => {
  const { balances, group, me, members } = summary;
  const balance = balances[me.id] ?? 0;
  const people = [...members.values()].filter((member) => member.leftAt === null).length;
  const amount = balance === 0 ? "Settled" : formatMoney(Math.abs(balance), group.currency);
  return (
    <li className="flex min-w-0 flex-col">
      <Item
        className="relative mt-10 min-h-48 flex-1 flex-col flex-nowrap items-stretch justify-between tone [a]:hover:bg-[color-mix(in_oklab,var(--surface),currentColor_8%)]"
        render={<Link params={{ groupId: group.id }} to="/groups/$groupId" />}
        style={{ "--tone": tone } as CSSProperties}
      >
        <CardCat cat={balance === 0 ? Resting : balance > 0 ? Cool : Grimacing} className="h-13" />
        <span className="flex flex-col items-start gap-2.5">
          <GroupFaces group={group} me={me} members={members} />
          <span className="w-full min-w-0">
            <span className="block truncate text-base font-semibold">{groupTitle(summary)}</span>
            <span className="block">{people === 1 ? "Only you" : `${people} people`}</span>
          </span>
        </span>
        <span className="@container">
          {balance === 0 ? null : (
            <span className="mb-1.5 block font-medium">
              {balance > 0 ? "You’re owed" : "You owe"}
            </span>
          )}
          <FitAmount size={2.25}>{amount}</FitAmount>
        </span>
      </Item>
    </li>
  );
};

/** Three cats huddle on its bottom edge. Lying down it is lower than they are, so their ears stick out. */
const NewGroupCard = ({ isAlone }: { isAlone: boolean }) => (
  <li
    className={cn(
      "@container flex min-w-0 flex-col",
      isAlone ? "col-span-full" : "max-lg:odd:col-span-2 lg:nth-[3n+1]:col-span-3",
    )}
  >
    <Item
      className="relative mt-10 min-h-48 flex-1 flex-col flex-nowrap items-stretch tone @min-[21rem]:mt-2 @min-[21rem]:min-h-20 @min-[21rem]:justify-center @min-[21rem]:px-5 @min-[21rem]:py-3.5 [a]:hover:bg-[color-mix(in_oklab,var(--surface),currentColor_8%)]"
      render={<Link search={{ open: "group" }} to="." />}
      style={{ "--tone": "var(--color-lime)" } as CSSProperties}
    >
      <span className="@container @min-[21rem]:mr-46">
        <FitAmount size={2.25}>New group</FitAmount>
        <span className="mt-1.5 block font-medium">Trip, flat, dinner</span>
      </span>
      <span className="absolute -inset-px -top-4 flex items-end justify-end overflow-hidden rounded-b-3xl text-[min(0.95rem,7.6cqw)] text-forest *:shrink-0">
        <Waving className="z-1 h-[5em] [--fur:#a9bbf5]" />
        <Cheering className="-ml-[1.7em] h-[6em] [--fur:#f5d565]" />
        <Peeking className="z-1 -ml-[1.7em] h-[5em] [--fur:#f0b6da]" />
      </span>
    </Item>
  </li>
);

const Welcome = () => (
  <main className="mx-auto flex min-h-[85dvh] w-full max-w-5xl flex-col px-4 pt-6 sm:px-6">
    <InviteCards />
    <PickUsername />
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
          <Link className={buttonVariants({ size: "lg" })} search={{ open: "group" }} to=".">
            New group
          </Link>
          <Link
            className={buttonVariants({ size: "lg", variant: "secondary" })}
            search={{ open: "friend" }}
            to="."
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
