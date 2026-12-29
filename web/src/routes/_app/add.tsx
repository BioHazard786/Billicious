import { Link, Navigate, createFileRoute } from "@tanstack/react-router";

import { EntityAvatar } from "@/components/entity-avatar";
import { Page, TopBar } from "@/components/page";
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
      <ul className="mt-6 flex flex-col gap-2">
        {summaries.map((summary) => {
          const friend = summary.group.direct ? friendIn(summary) : undefined;
          return (
            <li key={summary.group.id}>
              <Link
                className="flex items-center gap-4 rounded-3xl bg-card p-4 font-semibold outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                params={{ groupId: summary.group.id }}
                replace
                to="/groups/$groupId/add"
              >
                {friend ? (
                  <EntityAvatar
                    className="size-11"
                    id={friend.userId ?? friend.id}
                    image={friend.image}
                  />
                ) : (
                  <EntityAvatar className="size-11" id={summary.group.id} kind="group" />
                )}
                <span className="truncate">{groupTitle(summary)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
