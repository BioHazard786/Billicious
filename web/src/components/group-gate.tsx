import { Link } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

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
import { Loader } from "@/components/ui/loader";
import { useGroup, useStoreStatus, useTones } from "@/lib/store/hooks";

/** Gives the screens of a group their data and color, or says why there is none. */
export const GroupGate = ({
  children,
  id,
}: {
  children: ReactNode;
  /** When it isn't the group in the address. */
  id?: string;
}) => {
  const current = useGroupId() ?? "";
  const data = useGroup(id ?? current);
  const { loaded, online } = useStoreStatus();
  const tones = useTones();
  if (data) {
    return (
      <GroupContext value={data}>
        <div className="contents" style={{ "--tone": tones.get(data.group.id) } as CSSProperties}>
          {children}
        </div>
      </GroupContext>
    );
  }
  if (!loaded && online) {
    return (
      <main className="grid min-h-[60dvh] place-items-center">
        <Loader />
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
