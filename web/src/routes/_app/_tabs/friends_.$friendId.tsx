import { HandCoinsIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";
import { z } from "zod";

import { BalanceText } from "@/components/balance-text";
import Cool from "@/components/cats/cool";
import Party from "@/components/cats/party";
import Pleading from "@/components/cats/pleading";
import Stop from "@/components/cats/stop";
import Thrilled from "@/components/cats/thrilled";
import { RemindButton } from "@/components/debt-list";
import { EntityAvatar } from "@/components/entity-avatar";
import { FitAmount } from "@/components/fit-amount";
import { GroupFaces } from "@/components/group-faces";
import { Overlay, OverlayBar, useClose } from "@/components/overlay";
import { PosterPage, TopBar } from "@/components/page";
import { Receipt, ReceiptLine, ReceiptWithCat } from "@/components/receipt";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { UpiPay } from "@/components/upi-pay";
import { describeError } from "@/lib/api";
import { today } from "@/lib/dates";
import { formatMoney } from "@/lib/money/format";
import { settleFriend } from "@/lib/store/actions";
import { friendsOf, totalsWith, type Friend, type FriendTotal } from "@/lib/store/friends";
import { groupTitle, useStore, useSummaries } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

/** Everything between you and one friend, across all the groups you share. */
export const Route = createFileRoute("/_app/_tabs/friends_/$friendId")({
  component: FriendPage,
  validateSearch: z.object({
    /** The currency being settled, in an overlay. */
    settle: z.string().optional().catch(undefined),
  }),
});

function FriendPage() {
  const { friendId } = Route.useParams();
  const { settle } = Route.useSearch();
  const friend = friendsOf(useSummaries()).find(({ id }) => id === friendId);

  if (!friend) {
    return (
      <main className="flex min-h-[80dvh]">
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <Stop className="h-44 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>You don’t share a group with them.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link className={buttonVariants({ size: "lg" })} to="/friends">
              Your friends
            </Link>
          </EmptyContent>
        </Empty>
      </main>
    );
  }

  const { person, shared } = friend;
  const totals = totalsWith(friend);
  const net = totals[0]?.amount ?? 0;
  const Cat = totals.length === 0 ? Party : net > 0 ? Thrilled : net < 0 ? Pleading : Cool;
  return (
    <div className="contents" style={{ "--tone": "var(--color-lime)" } as CSSProperties}>
      <PosterPage
        className="tone"
        poster={
          <>
            <TopBar back={{ to: "/friends" }} />
            <header className="mt-6 flex items-center gap-4">
              <EntityAvatar className="size-16" id={friend.id} image={person.image} />
              <div className="min-w-0">
                <h1 className="line-clamp-2 text-2xl font-semibold tracking-tight break-words">
                  {person.name}
                </h1>
                <p>{shared.length === 1 ? "1 group" : `${shared.length} groups`} together</p>
              </div>
            </header>
            <div className="mt-8 grid gap-8 pb-4 lg:mr-72">
              {totals.length === 0 ? (
                <div className="@container">
                  <FitAmount size={7}>All settled</FitAmount>
                </div>
              ) : (
                totals.map((total) => (
                  <Total
                    friend={friend}
                    isOnly={totals.length === 1}
                    key={total.currency}
                    total={total}
                  />
                ))
              )}
            </div>
            <Cat className="absolute right-4 bottom-8 h-24 [--fur:var(--surface)] sm:right-6 sm:h-36 lg:h-60" />
          </>
        }
      >
        <h2 className="text-xl font-semibold tracking-tight">Group by group</h2>
        <ul className="mt-2">
          {shared.map(({ amount, summary }) => (
            <li key={summary.group.id}>
              <Item
                className="-mx-2 w-auto"
                render={<Link params={{ groupId: summary.group.id }} to="/groups/$groupId" />}
                size="sm"
              >
                <ItemMedia>
                  <GroupFaces group={summary.group} me={summary.me} members={summary.members} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    {summary.group.direct ? "Just the two of you" : groupTitle(summary)}
                  </ItemTitle>
                </ItemContent>
                <BalanceText amount={amount} currency={summary.group.currency} />
              </Item>
            </li>
          ))}
        </ul>
      </PosterPage>
      {settle ? (
        <Overlay
          isSmall
          key={settle}
          parent={{ params: { friendId }, search: {}, to: "/friends/$friendId" }}
        >
          <Settle currency={settle} friend={friend} />
        </Overlay>
      ) : null}
    </div>
  );
}

const Total = ({
  friend: { id, person },
  isOnly,
  total: { amount, currency, open },
}: {
  friend: Friend;
  isOnly: boolean;
  total: FriendTotal;
}) => {
  // A reminder is about one group, so it goes to the one where they owe the most.
  const most = open.reduce((a, b) => (b.amount > a.amount ? b : a));
  const place = most.summary.members.get(most.placeId);
  return (
    <section className="@container">
      <h2 className="text-lg font-semibold">
        {amount > 0
          ? `${person.name} pays you`
          : amount < 0
            ? `You pay ${person.name}`
            : `It evens out over ${open.length} groups`}
      </h2>
      <FitAmount className="mt-2" size={isOnly ? 7 : 4}>
        {formatMoney(Math.abs(amount), currency)}
      </FitAmount>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          className={cn(buttonVariants({ variant: null }), "tone-flip")}
          params={{ friendId: id }}
          search={{ settle: currency }}
          to="/friends/$friendId"
        >
          <HandCoinsIcon data-icon="inline-start" weight="bold" />
          Settle up
        </Link>
        {amount > 0 && place ? (
          <RemindButton
            className="bg-current/10 hover:bg-current/20"
            group={most.summary.group}
            person={place}
          />
        ) : null}
      </div>
    </section>
  );
};

/** Evens out all groups in one currency with one transfer of what is left between the two of you. */
const Settle = ({ currency, friend }: { currency: string; friend: Friend }) => {
  const store = useStore();
  const close = useClose();
  const { person } = friend;
  // Kept as it was when this opened, so the numbers stay after they are settled.
  const [total] = useState(() => totalsWith(friend).find((one) => one.currency === currency));
  const [state, setState] = useState<"busy" | "done" | "ready">("ready");
  const [failure, setFailure] = useState("");
  const [wentToPay, setWentToPay] = useState(false);

  if (!total) {
    return (
      <>
        <OverlayBar title="Settle up" />
        <p className="px-5 pb-8 text-muted-foreground">Nothing is open between you.</p>
      </>
    );
  }

  const { amount, open } = total;
  const money = formatMoney(Math.abs(amount), currency);
  const upiId = open
    .map(({ placeId, summary }) => summary.members.get(placeId)?.upiId)
    .find(Boolean);

  const canUseUpi = amount < 0 && currency === "INR" && upiId;

  if (state === "done") {
    return (
      <div
        className="flex min-h-full flex-col items-center justify-center overflow-hidden bg-lime px-4 pt-48 pb-10"
        data-lime
      >
        <ReceiptWithCat
          cat={Party}
          className="duration-700 ease-out motion-safe:animate-in motion-safe:slide-in-from-bottom-full"
        >
          <DialogTitle className="mb-6 type-display text-5xl font-black sm:text-6xl">
            Settled up
          </DialogTitle>
          <ReceiptLine label={amount < 0 ? `You paid ${person.name}` : `${person.name} paid you`}>
            <span className="font-semibold tabular-nums">{money}</span>
          </ReceiptLine>
          <ReceiptLine label="Evened out">
            <span className="font-semibold">
              {open.length === 1 ? "1 group" : `${open.length} groups`}
            </span>
          </ReceiptLine>
          <Button className="mt-5 w-full" onClick={close} size="lg">
            Done
          </Button>
        </ReceiptWithCat>
      </div>
    );
  }

  const save = async () => {
    setState("busy");
    setFailure("");
    try {
      await settleFriend(store, total, today());
      setState("done");
    } catch (error) {
      setFailure(describeError(error));
      setState("ready");
    }
  };

  return (
    <>
      <OverlayBar title={`Settle up with ${person.name}`} />
      <div className="flex flex-col gap-6 px-5 pb-8">
        <Receipt>
          {open.map(({ amount: part, summary }) => (
            <ReceiptLine
              key={summary.group.id}
              label={summary.group.direct ? "Just the two of you" : groupTitle(summary)}
            >
              <span className="text-right font-semibold tabular-nums">
                {part < 0 ? "you owe " : "you’re owed "}
                {formatMoney(Math.abs(part), currency)}
              </span>
            </ReceiptLine>
          ))}
          <div className="@container border-t-2 border-foreground pt-4 pb-3">
            <p className="font-semibold">
              {amount < 0
                ? `You pay ${person.name}`
                : amount > 0
                  ? `${person.name} pays you`
                  : "Nobody has to pay"}
            </p>
            <FitAmount className="mt-1" size={3.5}>
              {money}
            </FitAmount>
          </div>
        </Receipt>
        {canUseUpi ? (
          <UpiPay
            amount={-amount}
            onOpen={() => setWentToPay(true)}
            person={{ name: person.name, upiId }}
          />
        ) : null}
        {failure ? (
          <Alert variant="destructive">
            <AlertTitle>{failure}</AlertTitle>
          </Alert>
        ) : null}
        <Button
          disabled={state === "busy"}
          onClick={save}
          size="lg"
          variant={canUseUpi && !wentToPay ? "secondary" : "default"}
        >
          {wentToPay ? "It went through, save it" : "Save as settled"}
        </Button>
      </div>
    </>
  );
};
