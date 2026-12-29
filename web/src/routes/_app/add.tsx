import { Link, Navigate, createFileRoute } from "@tanstack/react-router";

import { EntityAvatar } from "@/components/entity-avatar";
import { Page, TopBar } from "@/components/page";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { friendIn, groupTitle, useSummaries } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/add")({ component: PickGroup });

/** An expense always belongs to a group, so choose it first. */
function PickGroup() {
  const summaries = useSummaries();
  const [only] = summaries;
  if (!only) return <Navigate replace to="/groups/new" />;
  if (summaries.length === 1) {
    return <Navigate params={{ groupId: only.group.id }} replace to="/groups/$groupId/add" />;
  }
  return (
    <Page narrow>
      <TopBar back={{ to: "/" }} close title="Who’s it with?" />
      <ItemGroup className="mt-6">
        {summaries.map((summary) => {
          const friend = summary.group.direct ? friendIn(summary) : undefined;
          return (
            <li key={summary.group.id}>
              <Item
                render={
                  <Link params={{ groupId: summary.group.id }} replace to="/groups/$groupId/add" />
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
              </Item>
            </li>
          );
        })}
      </ItemGroup>
    </Page>
  );
}
