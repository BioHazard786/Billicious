import { DownloadSimpleIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import Cheering from "@/components/cats/cheering";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar } from "@/components/overlay";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatMoney } from "@/lib/money/format";
import { recapOf } from "@/lib/recap";
import { canShareFile, saveFile, shareFile } from "@/lib/share";
import { showDate } from "@/lib/show-date";
import { useTones } from "@/lib/store/hooks";

const WIDTH = 1080;
const HEIGHT = 1920;
const EDGE = 90;
const INK = "#163300";
const FAINT = "#565a51";
const display = (size: number) => `900 semi-condensed ${size}px "Archivo Variable"`;
const words = (size: number, weight = 600) => `${weight} ${size}px "Inter Variable"`;

interface Picture {
  big: string;
  dates: string;
  facts: { amount?: string; label: string; value: string }[];
  name: string;
  tone: string;
  under: string;
}

/** Draws it on this device, so nothing is sent anywhere. `cat` is the drawing to put on it. */
const draw = async ({ big, dates, facts, name, tone, under }: Picture, cat: SVGElement) => {
  const texts = [big, dates, name, under, ...facts.flatMap(Object.values)].join("");
  await Promise.all([
    document.fonts.load(display(100), texts.toUpperCase()),
    document.fonts.load(words(40), texts),
    document.fonts.load(words(40, 400), texts),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const paper = canvas.getContext("2d");
  if (!paper) throw new Error("This browser can’t draw");
  const inside = WIDTH - 2 * EDGE;

  const write = (text: string, x: number, y: number, font: string, color = INK) => {
    paper.font = font;
    paper.fillStyle = color;
    paper.fillText(text, x, y);
  };
  const widthOf = (text: string, font: string) => {
    paper.font = font;
    return paper.measureText(text).width;
  };
  const cut = (text: string, font: string, room: number) => {
    if (widthOf(text, font) <= room) return text;
    const letters = [...text];
    while (letters.length > 1 && widthOf(`${letters.join("")}…`, font) > room) letters.pop();
    return `${letters.join("").trimEnd()}…`;
  };
  /** The biggest size at which the text fits on one line. */
  const fit = (text: string, most: number) =>
    Math.min(most, Math.floor((most * inside) / widthOf(text, display(most))));

  paper.fillStyle = tone;
  paper.fillRect(0, 0, WIDTH, HEIGHT);

  write(dates, EDGE, 150, words(42));
  const title = name.toUpperCase();
  const titleSize = Math.max(fit(title, 130), 64);
  write(cut(title, display(titleSize), inside), EDGE, 190 + titleSize * 0.8, display(titleSize));

  const bigSize = fit(big.toUpperCase(), 300);
  const bigEnd = 420 + bigSize * 0.75;
  write(big.toUpperCase(), EDGE, bigEnd, display(bigSize));
  write(under, EDGE, bigEnd + 105, words(42));

  // The facts are on a receipt with a torn edge, and the cat looks out from below it.
  const row = 165;
  const top = bigEnd + 170;
  const bottom = top + 50 + facts.length * row;
  const size = 520;
  paper.save();
  paper.translate(WIDTH - size, HEIGHT - size);
  paper.scale(size / 1024, size / 1024);
  for (const path of cat.querySelectorAll("path")) {
    paper.fillStyle = path.classList.contains("fill-[var(--fur,none)]") ? "#ffffff" : INK;
    const rule = path.getAttribute("fill-rule") === "evenodd" ? "evenodd" : "nonzero";
    paper.fill(new Path2D(path.getAttribute("d") ?? ""), rule);
  }
  paper.restore();

  const teeth = 30;
  paper.fillStyle = "#ffffff";
  paper.beginPath();
  paper.roundRect(EDGE - 40, top, inside + 80, bottom - top, [48, 48, 0, 0]);
  paper.fill();
  paper.beginPath();
  paper.moveTo(EDGE - 40, bottom - 1);
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const step = (inside + 80) / teeth;
    paper.lineTo(EDGE - 40 + (tooth + 0.5) * step, bottom + 20);
    paper.lineTo(EDGE - 40 + (tooth + 1) * step, bottom - 1);
  }
  paper.fill();

  facts.forEach(({ amount, label, value }, at) => {
    const y = top + 30 + at * row;
    if (at > 0) {
      paper.strokeStyle = "#a9afa3";
      paper.lineWidth = 2;
      paper.setLineDash([10, 10]);
      paper.beginPath();
      paper.moveTo(EDGE, y);
      paper.lineTo(WIDTH - EDGE, y);
      paper.stroke();
    }
    write(label, EDGE, y + 62, words(34, 400), FAINT);
    const amountWidth = amount ? widthOf(amount, words(46)) + 40 : 0;
    write(cut(value, words(46), inside - amountWidth), EDGE, y + 122, words(46));
    if (amount) write(amount, WIDTH - EDGE - amountWidth + 40, y + 122, words(46));
  });

  write("Split with", EDGE, HEIGHT - 150, words(38));
  write("BILLICIOUS", EDGE, HEIGHT - 90, display(64));

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"),
  );
};

/** A picture of what the group spent, to send to the others. */
export const Recap = () => {
  const { expenses, group, members } = useCurrentGroup();
  const tone = useTones().get(group.id) ?? "";
  const cat = useRef<HTMLDivElement>(null);
  const [hidesAmounts, setHidesAmounts] = useState(false);
  const [picture, setPicture] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  const recap = recapOf(expenses, group.categories);
  const everyone = [...members.values()];
  const name = group.direct ? everyone.map((member) => member.name).join(" & ") : group.name;

  const make = useEffectEvent(async () => {
    const drawing = cat.current?.querySelector("svg");
    if (!recap || !drawing) return null;
    const { biggest, category, count, from, payer, to, total } = recap;
    const money = (amount: number) =>
      hidesAmounts ? undefined : formatMoney(amount, group.currency);
    const counted = `${count} ${count === 1 ? "expense" : "expenses"}`;
    const people = `${everyone.length} people`;
    const blob = await draw(
      {
        big: money(total) ?? counted,
        dates: from === to ? showDate(from) : `${showDate(from)} – ${showDate(to)}`,
        facts: [
          { amount: money(category.amount), label: "Most went on", value: category.label },
          { amount: money(biggest.amount), label: "Biggest expense", value: biggest.title },
          {
            amount: money(payer.amount),
            label: "Paid the most",
            value: members.get(payer.id)?.name ?? "Someone",
          },
        ],
        name,
        tone,
        under: hidesAmounts ? `between ${people}` : `${counted} between ${people}`,
      },
      drawing,
    );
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
        <div hidden ref={cat}>
          <Cheering />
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
