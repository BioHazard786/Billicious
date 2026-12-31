import { Link, Navigate } from "@tanstack/react-router";

import { BalanceText } from "@/components/balance-text";
import Party from "@/components/cats/party";
import { EntityAvatar } from "@/components/entity-avatar";
import { OverlayBar } from "@/components/overlay";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { friendIn, groupTitle, useSummaries } from "@/lib/store/hooks";

/** Settling up outside a group: first, which one. Only where this person pays or gets something. */
export const DebtPicker = () => {
  const summaries = useSummaries().filter(({ debts, me }) =>
    debts.some(({ from, to }) => from === me.id || to === me.id),
  );
  const [only] = summaries;
  if (!only) {
    return (
      <>
        <OverlayBar title="Settle up" />
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <Party className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyTitle>All settled</EmptyTitle>
            <EmptyDescription>You owe nobody, and nobody owes you.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </>
    );
  }
  if (summaries.length === 1) {
    return <Navigate params={{ groupId: only.group.id }} replace to="/groups/$groupId/settle" />;
  }
  return (
    <>
      <OverlayBar title="Settle up with" />
      <ItemGroup className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {summaries.map((summary) => {
          const friend = summary.group.direct ? friendIn(summary) : undefined;
          return (
            <li key={summary.group.id}>
              <Item
                render={
                  <Link
                    params={{ groupId: summary.group.id }}
                    replace
                    to="/groups/$groupId/settle"
                  />
                }
                variant="muted"
              >
                <ItemMedia>
                  {friend ? (
                    <EntityAvatar
                      className="size-11"
                      id={friend.userId ?? friend.id}
                      image={friend.image}
                    />
                  ) : (
                    <EntityAvatar className="size-11" id={summary.group.id} kind="group" />
                  )}
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{groupTitle(summary)}</ItemTitle>
                </ItemContent>
                <BalanceText
                  amount={summary.balances[summary.me.id] ?? 0}
                  currency={summary.group.currency}
                />
              </Item>
            </li>
          );
        })}
      </ItemGroup>
    </>
  );
};
