import { Link } from "@tanstack/react-router";

import { EntityAvatar } from "@/components/entity-avatar";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { friendIn, groupTitle, useSummaries } from "@/lib/store/hooks";

/** Picks the group or friend a new expense is with. `replace` leaves the picker out of the history. */
export const GroupPicker = ({ replace }: { replace?: boolean }) => {
  const summaries = useSummaries();
  return (
    <ItemGroup>
      {summaries.map((summary) => {
        const friend = summary.group.direct ? friendIn(summary) : undefined;
        return (
          <li key={summary.group.id}>
            <Item
              render={
                <Link
                  params={{ groupId: summary.group.id }}
                  replace={replace}
                  to="/groups/$groupId/add"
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
            </Item>
          </li>
        );
      })}
    </ItemGroup>
  );
};
