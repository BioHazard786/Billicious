import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import Stop from "@/components/cats/stop";
import { GroupContext, useGroupId } from "@/components/group-context";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useGroup, useStoreStatus } from "@/lib/store/hooks";

/** Gives the screens of the group in the address their data, or says why there is none. */
export const GroupGate = ({ children }: { children: ReactNode }) => {
  const data = useGroup(useGroupId() ?? "");
  const { loaded, online } = useStoreStatus();
  if (data) return <GroupContext value={data}>{children}</GroupContext>;
  if (!loaded && online) {
    return (
      <main className="grid min-h-[60dvh] place-items-center">
        <Spinner className="size-6" />
      </main>
    );
  }
  return (
    <main className="flex min-h-[80dvh]">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Stop className="h-44 text-forest dark:text-lime" />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="type-display text-4xl">Not your group</h1>
          </EmptyTitle>
          <EmptyDescription>
            {loaded
              ? "It was deleted, or you’re no longer in it. Ask someone there for a new invite link."
              : "It isn’t saved on this device yet. Connect to load it."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link className={buttonVariants({ size: "lg" })} to="/">
            Go home
          </Link>
        </EmptyContent>
      </Empty>
    </main>
  );
};
