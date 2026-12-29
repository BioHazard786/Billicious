import { ShareNetworkIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ActionRow, actionRow } from "@/components/action-row";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar, useClose } from "@/components/overlay";
import { PersonPicker } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { shareInvite } from "@/lib/share-invite";
import { addMember, inviteTo, type NewPerson } from "@/lib/store/actions";
import { isWaiting, useStore } from "@/lib/store/hooks";
import type { Member } from "@/lib/store/store";

const fail = (error: unknown) => toast.add({ title: describeError(error), type: "error" });

/** What to say about someone who isn't in the group yet. */
export const placeStatus = (place: Member) =>
  isWaiting(place) ? "invited" : place.declinedAt ? "said no" : "not joined";

/** Adds people to the current group, or asks someone to take over `place`. */
export const AddPeople = ({
  autoFocus,
  onDone,
  place,
}: {
  autoFocus?: boolean;
  onDone?: () => void;
  place?: Member;
}) => {
  const store = useStore();
  const { active, group, members } = useCurrentGroup();
  const [text, setText] = useState("");
  const waiting = [...members.values()].filter(isWaiting);

  const add = async (person: NewPerson) => {
    try {
      if (place && person.userId) await inviteTo(store, group.id, place.id, person.userId);
      else await addMember(store, group.id, person);
      toast.add({
        title: person.userId ? `${person.name} is invited` : `${person.name} is added`,
        type: "success",
      });
      onDone?.();
    } catch (error) {
      fail(error);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <PersonPicker
        autoFocus={autoFocus}
        except={
          new Set([
            ...active.map((member) => member.userId),
            ...waiting.map((member) => member.invitedUserId),
          ])
        }
        hint={
          place
            ? `They take over ${place.name}’s expenses and balance when they accept.`
            : "With an @username they get an invite. A name alone works too, without an account."
        }
        id="person"
        label={place ? `Who is ${place.name}?` : "Add someone"}
        mustJoin={place !== undefined}
        onPick={add}
        onText={setText}
        text={text}
      />
    </div>
  );
};

/** Lies over a group: pick someone you know, type a username, or send the link. */
export const InvitePeople = ({ placeId }: { placeId?: string }) => {
  const store = useStore();
  const close = useClose();
  const { group, members } = useCurrentGroup();
  const place = placeId ? members.get(placeId) : undefined;
  const waiting = place && isWaiting(place);

  return (
    <>
      <OverlayBar title={place ? `Invite ${place.name}` : "Add people"} />
      <div className="px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {waiting ? (
          <>
            <p className="text-muted-foreground">
              {place.name} hasn’t answered yet. The invite waits on their Home screen.
            </p>
            <Button
              className="mt-4 w-full"
              onClick={() => inviteTo(store, group.id, place.id, null).then(close, fail)}
              size="lg"
              variant="secondary"
            >
              Take the invite back
            </Button>
          </>
        ) : (
          <>
            <AddPeople autoFocus onDone={place ? close : undefined} place={place} />
            <div className="-mx-2 mt-4 border-t pt-2">
              <Button
                className={actionRow}
                disabled={!group.inviteToken}
                onClick={() => shareInvite(group.inviteToken, group.name)}
                variant="ghost"
              >
                <ActionRow
                  description={
                    group.inviteToken
                      ? "For anyone who isn’t on Billicious yet."
                      : "Connect once to get this group’s link."
                  }
                  icon={ShareNetworkIcon}
                  title="Share a link"
                />
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );
};
