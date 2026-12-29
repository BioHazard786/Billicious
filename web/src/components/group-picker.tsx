import { PlusIcon } from "@phosphor-icons/react";
import { Link, Navigate } from "@tanstack/react-router";

import { EntityAvatar } from "@/components/entity-avatar";
import { NewGroup } from "@/components/new-group";
import { OverlayBar } from "@/components/overlay";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { friendIn, groupTitle, useSummaries } from "@/lib/store/hooks";

/** An expense always belongs to a group or friend, so choose that first. */
export const GroupPicker = () => {
  const summaries = useSummaries();
  const [only] = summaries;
  if (!only) return <NewGroup isFriend={false} />;
  if (summaries.length === 1) {
    return <Navigate params={{ groupId: only.group.id }} replace to="/groups/$groupId/add" />;
  }
  return (
    <>
      <OverlayBar title="Who’s it with?" />
      <ItemGroup className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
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
        <li>
          <Item
            render={<Link replace search={(now) => ({ ...now, open: "group" })} to="." />}
            variant="outline"
          >
            <ItemMedia>
              <span className="flex size-11 items-center justify-center rounded-[28%] bg-primary text-primary-foreground">
                <PlusIcon className="size-5" weight="bold" />
              </span>
            </ItemMedia>
            <ItemContent>
              <ItemTitle>New group</ItemTitle>
            </ItemContent>
          </Item>
        </li>
      </ItemGroup>
    </>
  );
};
