import { PlusIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { BalanceText } from "@/components/balance-text";
import Waving from "@/components/cats/waving";
import { EntityAvatar } from "@/components/entity-avatar";
import { ListHeading, Page, PageTitle } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { friendsOf, totalsWith, type Friend } from "@/lib/store/friends";
import { groupTitle, useSummaries } from "@/lib/store/hooks";

import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/friends")({ component: Friends });

/** Someone you share one group with opens that group. With more there is a page for the two of you. */
const FriendRow = ({ friend }: { friend: Friend }) => {
  const { id, person, shared } = friend;
  const [first] = shared;
  if (!first) return null;
  const { group } = first.summary;
  return (
    <li>
      <Item
        className="-mx-2 w-auto"
        render={
          shared.length === 1 ? (
            <Link params={{ groupId: group.id }} to="/groups/$groupId" />
          ) : (
            <Link params={{ friendId: id }} to="/friends/$friendId" />
          )
        }
        size="sm"
      >
        <ItemMedia>
          <EntityAvatar className="size-12" id={id} image={person.image} />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{person.name}</ItemTitle>
          <ItemDescription className="line-clamp-1">
            {shared.length > 1
              ? `${shared.length} groups together`
              : group.direct
                ? "Just the two of you"
                : groupTitle(first.summary)}
          </ItemDescription>
        </ItemContent>
        <span className="flex flex-col gap-2">
          {totalsWith(friend).map(({ amount, currency, open }) =>
            amount === 0 ? (
              <span className="text-right text-sm text-muted-foreground" key={currency}>
                even over {open.length} groups
              </span>
            ) : (
              <BalanceText amount={amount} currency={currency} key={currency} />
            ),
          )}
        </span>
      </Item>
    </li>
  );
};

function Friends() {
  const friends = friendsOf(useSummaries());
  const [open, settled] = [true, false].map((isOpen) =>
    friends
      .filter((friend) => friend.shared.some(({ amount }) => amount !== 0) === isOpen)
      .map((friend) => <FriendRow friend={friend} key={friend.id} />),
  );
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
          !rows?.length ? null : (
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
