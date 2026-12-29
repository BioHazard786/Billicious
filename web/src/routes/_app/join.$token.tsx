import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import type { readInvite } from "@/api/invites";
import Split from "@/components/cats/split";
import Stop from "@/components/cats/stop";
import { EntityAvatar } from "@/components/entity-avatar";
import { ReceiptWithCat } from "@/components/receipt";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { ApiFailure, api, describeError } from "@/lib/api";
import { useStore } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/join/$token")({ component: Join });

type Invite = Awaited<ReturnType<typeof readInvite>>;

function Join() {
  const { token } = Route.useParams();
  const store = useStore();
  const navigate = useNavigate();
  const [invite, setInvite] = useState<Invite>();
  const [isDead, setIsDead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    let isCurrent = true;
    api<Invite>("GET", `invites/${encodeURIComponent(token)}`).then(
      (found) => {
        if (!isCurrent) return;
        if (found.joined) {
          void navigate({
            params: { groupId: found.groupId },
            replace: true,
            to: "/groups/$groupId",
          });
        } else setInvite(found);
      },
      (error: unknown) => {
        if (!isCurrent) return;
        if (error instanceof ApiFailure && error.status === 404) setIsDead(true);
        else if (error instanceof ApiFailure && error.status === 401) {
          void navigate({ replace: true, search: { redirect: `/join/${token}` }, to: "/login" });
        } else setFailure(describeError(error));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [navigate, token]);

  const join = async (memberId: string | null) => {
    setBusy(true);
    setFailure("");
    try {
      const { groupId } = await api<{ groupId: string }>(
        "POST",
        `invites/${encodeURIComponent(token)}`,
        { memberId },
      );
      await store.pull();
      await navigate({ params: { groupId }, replace: true, to: "/groups/$groupId" });
    } catch (error) {
      setFailure(
        error instanceof ApiFailure && error.code === "conflict"
          ? "Someone just claimed that name. Pick another."
          : describeError(error),
      );
      setBusy(false);
    }
  };

  if (isDead) {
    return (
      <main className="flex min-h-dvh">
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <Stop className="h-48 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyTitle>
              <h1 className="type-display text-5xl">This link expired</h1>
            </EmptyTitle>
            <EmptyDescription>
              Someone replaced it, or the group is gone. Ask for a new link.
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
  }

  const alert = failure ? (
    <Alert variant="destructive">
      <AlertTitle>{failure}</AlertTitle>
    </Alert>
  ) : null;
  if (!invite) {
    return (
      <main className="grid min-h-dvh place-items-center px-6">
        {alert ?? <Spinner className="size-6" />}
      </main>
    );
  }

  const canJoinAsNew = !invite.direct;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-lime px-4 pt-40 pb-10 sm:pt-52">
      <ReceiptWithCat cat={Split}>
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-muted-foreground">You’re invited to</p>
            <h1 className="mt-2 type-display text-4xl break-words sm:text-5xl">
              {invite.direct ? "Split bills together" : invite.name}
            </h1>
          </div>
          {alert}
          {invite.places.length > 0 ? (
            <section>
              <h2 className="mb-1 text-lg font-semibold tracking-tight">Which one is you?</h2>
              <p className="mb-3 text-sm text-muted-foreground">
                You take over that name’s expenses and balance.
              </p>
              <ItemGroup>
                {invite.places.map((place) => (
                  <li key={place.id}>
                    <Item
                      className="text-left hover:bg-accent disabled:opacity-50"
                      render={
                        <button disabled={busy} onClick={() => join(place.id)} type="button" />
                      }
                      variant="muted"
                    >
                      <ItemMedia>
                        <EntityAvatar className="size-11" id={place.id} />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>{place.name}</ItemTitle>
                      </ItemContent>
                    </Item>
                  </li>
                ))}
              </ItemGroup>
            </section>
          ) : null}
          {canJoinAsNew ? (
            <Button
              disabled={busy}
              onClick={() => join(null)}
              size="lg"
              variant={invite.places.length > 0 ? "secondary" : "default"}
            >
              {invite.places.length > 0 ? "I’m not listed" : "Join the group"}
            </Button>
          ) : invite.places.length === 0 ? (
            <p className="text-muted-foreground">
              This is a tab between two people, and both are already here.
            </p>
          ) : null}
        </div>
      </ReceiptWithCat>
    </main>
  );
}
