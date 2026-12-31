import { DownloadSimpleIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useRef, useState, type ComponentType } from "react";

import Cheering from "@/components/cats/cheering";
import Cool from "@/components/cats/cool";
import Grimacing from "@/components/cats/grimacing";
import Pleading from "@/components/cats/pleading";
import Resting from "@/components/cats/resting";
import Sipping from "@/components/cats/sipping";
import Thrilled from "@/components/cats/thrilled";
import Waving from "@/components/cats/waving";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar } from "@/components/overlay";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatMoney } from "@/lib/money/format";
import { recapOf, type Mood } from "@/lib/recap";
import { MOST_CATS, drawRecap } from "@/lib/recap-picture";
import { canShareFile, saveFile, shareFile } from "@/lib/share";
import { showDate } from "@/lib/show-date";
import { useTones } from "@/lib/store/hooks";

/** Billi's friends, by how someone stands. People in the same mood take turns. */
const CATS: Record<Mood, ComponentType[]> = {
  even: [Resting, Sipping],
  owed: [Cool, Thrilled, Waving],
  owes: [Pleading, Grimacing],
  party: [Waving, Cheering, Thrilled, Cool],
};

/** A picture of what the group spent, to send to the others. */
export const Recap = () => {
  const { expenses, group, members } = useCurrentGroup();
  const tone = useTones().get(group.id) ?? "";
  const cats = useRef<HTMLDivElement>(null);
  const [hidesAmounts, setHidesAmounts] = useState(false);
  const [picture, setPicture] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  const recap = recapOf(expenses, group.categories);
  const name = group.direct
    ? [...members.values()].map((member) => member.name).join(" & ")
    : group.name;
  const nameOf = (id: string) => members.get(id)?.name ?? "Someone";
  const turns = new Map<Mood, number>();
  const photo = (recap?.people ?? []).slice(0, MOST_CATS).map(({ id, mood }) => {
    const turn = turns.get(mood) ?? 0;
    turns.set(mood, turn + 1);
    return { Cat: CATS[mood][turn % CATS[mood].length]!, id };
  });

  const make = useEffectEvent(async () => {
    const [sitter, ...drawings] = cats.current?.querySelectorAll("svg") ?? [];
    if (!recap || !sitter) return null;
    const { biggest, category, count, from, isSettled, parts, people, to, total } = recap;
    const money = (amount: number) =>
      hidesAmounts ? undefined : formatMoney(amount, group.currency);
    const counted = `${count.toLocaleString()} ${count === 1 ? "expense" : "expenses"}`;
    const between = people.length === 1 ? "by one person" : `between ${people.length} people`;
    const payer = people[0]!;
    const blob = await drawRecap({
      big: money(total) ?? counted,
      dates: from === to ? showDate(from) : `${showDate(from)} – ${showDate(to)}`,
      facts: [
        {
          amount: money(category.amount),
          label: "Most went on",
          look: category.look,
          value: category.look.label,
        },
        {
          amount: money(biggest.amount),
          label: "Biggest expense",
          look: biggest.look,
          value: biggest.title,
        },
        {
          amount: money(payer.paid),
          label: "Paid the most",
          look: null,
          value: nameOf(payer.id),
        },
      ],
      hasConfetti: isSettled,
      name,
      parts,
      people: photo.flatMap(({ id }, at) => {
        const drawing = drawings[at];
        return drawing ? { cat: drawing, name: nameOf(id) } : [];
      }),
      sitter,
      tone,
      under: isSettled ? "All settled" : hidesAmounts ? between : `${counted} ${between}`,
    });
    const title = name.replaceAll(/[^\p{L}\p{N}]+/gu, "-");
    return new File([blob], `${title}-recap.png`, { type: blob.type });
  });

  useEffect(() => {
    let isCurrent = true;
    let url = "";
    make()
      .then((file) => {
        if (!file || !isCurrent) return;
        url = URL.createObjectURL(file);
        setPicture({ file, url });
      })
      .catch((error: unknown) => {
        console.warn(error);
        setFailed(true);
      });
    return () => {
      isCurrent = false;
      URL.revokeObjectURL(url);
    };
  }, [hidesAmounts]);

  const canShare = picture && canShareFile(picture.file);
  return (
    <>
      <OverlayBar title="Recap" />
      <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {/* The picture is painted from these. */}
        <div hidden ref={cats}>
          <Sipping />
          {photo.map(({ Cat, id }) => (
            <span data-wide={Cat === Cheering ? "" : undefined} key={id}>
              <Cat />
            </span>
          ))}
        </div>
        {!recap ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyDescription>Add an expense first.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : failed ? (
          <Alert variant="destructive">
            <AlertTitle>This browser couldn’t draw the picture. Try another one.</AlertTitle>
          </Alert>
        ) : (
          <>
            {picture ? (
              <img
                alt={`Recap of ${name}`}
                className="mx-auto aspect-[9/16] h-[min(55dvh,32rem)] rounded-3xl"
                src={picture.url}
              />
            ) : (
              <Skeleton className="mx-auto aspect-[9/16] h-[min(55dvh,32rem)] rounded-3xl" />
            )}
            <Field className="my-5" orientation="horizontal">
              <FieldLabel className="flex-1 text-base font-semibold" htmlFor="hide-amounts">
                Hide amounts
              </FieldLabel>
              <Switch checked={hidesAmounts} id="hide-amounts" onCheckedChange={setHidesAmounts} />
            </Field>
            <Button
              className="w-full"
              disabled={!picture}
              onClick={() => {
                if (!picture) return;
                if (canShare) void shareFile(picture.file);
                else saveFile(picture.file, picture.file.name);
              }}
              size="lg"
            >
              {canShare ? (
                <ShareNetworkIcon data-icon="inline-start" weight="bold" />
              ) : (
                <DownloadSimpleIcon data-icon="inline-start" weight="bold" />
              )}
              {canShare ? "Share" : "Download"}
            </Button>
          </>
        )}
      </div>
    </>
  );
};
