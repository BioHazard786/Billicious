import { useNavigate } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";

import { CardCat } from "@/components/card-cat";
import Waving from "@/components/cats/waving";
import { Button } from "@/components/ui/button";
import { Item, ItemGroup } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { answerInvite } from "@/lib/store/actions";
import { useInvites, useStore } from "@/lib/store/hooks";
import type { Invite } from "@/lib/store/store";
import { tonesOf } from "@/lib/tones";

const InviteCard = ({ invite }: { invite: Invite }) => {
  const store = useStore();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"no" | "yes" | null>(null);

  const answer = async (accept: boolean) => {
    setBusy(accept ? "yes" : "no");
    try {
      await answerInvite(store, invite.id, accept);
      if (accept) {
        await navigate({ params: { groupId: invite.groupId }, to: "/groups/$groupId" });
      }
    } catch (error) {
      toast.add({ title: describeError(error), type: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="pt-10">
      <Item
        className="relative flex-col flex-nowrap items-stretch gap-5 tone p-5"
        // The color it will have as a group, unless that one is taken.
        style={
          {
            "--tone": tonesOf([{ createdAt: 0, id: invite.groupId }]).get(invite.groupId),
          } as CSSProperties
        }
      >
        <CardCat cat={Waving} className="h-13" />
        <div>
          <p className="text-base">
            {invite.direct
              ? `${invite.invitedBy} wants to share a tab with you`
              : `${invite.invitedBy} invites you to`}
          </p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight break-words">
            {invite.direct ? "Just the two of you" : invite.name}
          </h3>
          {invite.direct ? null : (
            <p className="mt-1">
              {invite.people === 1 ? "1 person so far" : `${invite.people} people`}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            className="tone-flip hover:opacity-90"
            disabled={busy !== null}
            onClick={() => answer(true)}
            // `tone-flip` brings its own colors.
            variant={null}
          >
            {busy === "yes" ? <Spinner data-icon="inline-start" /> : null}
            Join
          </Button>
          <Button
            className="bg-current/10 hover:bg-current/20 hover:text-current"
            disabled={busy !== null}
            onClick={() => answer(false)}
            variant="ghost"
          >
            {busy === "no" ? <Spinner data-icon="inline-start" /> : null}
            No thanks
          </Button>
        </div>
      </Item>
    </li>
  );
};

/** Groups others want this person in, waiting for a yes or no. */
export const InviteCards = () => {
  const invites = useInvites();
  if (invites.length === 0) return null;
  return (
    <section className="mb-10">
      <h2 className="text-xl font-semibold tracking-tight">Invites</h2>
      <ItemGroup className="gap-3 sm:grid sm:grid-cols-2">
        {invites.map((invite) => (
          <InviteCard invite={invite} key={invite.id} />
        ))}
      </ItemGroup>
    </section>
  );
};
