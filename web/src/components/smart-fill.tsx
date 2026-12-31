import { CameraIcon, MicrophoneIcon, SparkleIcon, StopIcon } from "@phosphor-icons/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import Thinking from "@/components/cats/thinking";
import { PhotoButton } from "@/components/photo-button";
import { SHORTCUTS } from "@/components/shortcut";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MoneyIn, readReceipt, readSentence, type Result, type Step } from "@/lib/ai";
import { fillFrom } from "@/lib/ai/reading";
import { startListening, speechSupport } from "@/lib/ai/speech";
import type { Place } from "@/lib/categories";
import { today } from "@/lib/dates";
import type { Draft } from "@/lib/draft";
import { takeShared } from "@/lib/shared";
import type { Member } from "@/lib/store/store";

const WORKING: Record<Step, string> = {
  photo: "Reading the photo on this device. The first time takes longer.",
  thinking: "Working out the expense…",
};

const MAX_TEXT = 500;

/** Fills in the form from a receipt or a sentence. Never saves anything by itself. */
export const SmartFill = ({
  currency,
  guess,
  meId,
  members,
  onFill,
}: {
  currency: string;
  /** Where a title belongs in this group. */
  guess: (title: string) => Place;
  meId: string;
  members: Member[];
  /** With the photo it came from, if any. */
  onFill: (part: Partial<Draft>, photo: File | null) => void;
}) => {
  const [step, setStep] = useState<Step | null>(null);
  const [isDescribing, setIsDescribing] = useState(false);
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ isBad: boolean; text: string } | null>(null);
  const [speech, setSpeech] = useState<Awaited<ReturnType<typeof speechSupport>>>("none");
  const [stop, setStop] = useState<(() => void) | null>(null);
  const isOpen = useRef(true);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    isOpen.current = true;
    void speechSupport().then(setSpeech);
    return () => {
      isOpen.current = false;
    };
  }, []);
  // Leaving the page must turn the microphone off.
  useEffect(() => () => stop?.(), [stop]);

  const run = async (photo: File | null, read: () => Promise<Result>) => {
    setMessage(null);
    try {
      const { note, reading } = await read();
      if (!isOpen.current) return;
      const part = fillFrom(reading, { currency, guess, meId, people: members, today: today() });
      if (!part.amount) {
        setMessage({
          isBad: true,
          text: photo
            ? "No amounts found in that photo. Try again with more light, straight from above."
            : "Say how much it was, such as “Dinner 2400 paid by me”.",
        });
        return;
      }
      onFill(part, photo);
      setIsDescribing(false);
      setText("");
      setMessage({
        isBad: false,
        text: `${note ? `${note} ` : ""}Filled in. Check the amounts before you add it.`,
      });
    } catch (error) {
      console.warn(error);
      if (!isOpen.current) return;
      setMessage({
        isBad: true,
        text:
          error instanceof MoneyIn
            ? "This is money you received, not an expense. If a friend paid you back, use “Settle up” in the group. If it’s a refund, choose Refund and type it in."
            : navigator.onLine
              ? "That photo couldn’t be read. Try another one, or type it in."
              : "The first scan needs a connection. After that it works offline.",
      });
    } finally {
      setStep(null);
    }
  };

  const context = { currency, people: members.map((member) => member.name), today: today() };

  const listen = () => {
    const before = text ? `${text} ` : "";
    setMessage(null);
    const end = startListening({
      isLocal: speech === "local",
      onEnd: (failure) => {
        setStop(null);
        if (failure) setMessage({ isBad: true, text: failure });
      },
      onText: (heard) => setText(before + heard),
    });
    setStop(() => end);
  };

  const scan = (photo: File) => run(photo, () => readReceipt(photo, context, setStep));

  // Opened by sharing something from another app.
  const takeIn = useEffectEvent(async () => {
    const shared = await takeShared();
    if (shared instanceof File) {
      await scan(shared);
    } else if (shared) {
      setIsDescribing(true);
      setText(shared.slice(0, MAX_TEXT));
    }
  });
  useEffect(() => {
    takeIn().catch(console.warn);
  }, []);

  const canFillIn = isDescribing && !step && text.trim() !== "" && stop === null;
  const fillIn = () => {
    setStep("thinking");
    void run(null, () => readSentence(text.trim(), context));
  };
  // On the box itself, so that the form around it is not saved.
  useHotkey(SHORTCUTS.save, () => canFillIn && fillIn(), {
    enabled: isDescribing && !step,
    meta: { name: "Fill in" },
    target: box,
  });

  if (step) {
    return (
      <div className="flex items-center gap-4 rounded-[2rem] bg-lime p-5 text-forest" role="status">
        <Thinking className="h-20 shrink-0 motion-safe:animate-pulse" />
        <p className="font-semibold text-balance">{WORKING[step]}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <PhotoButton onPick={(file) => void scan(file)} size="lg">
          <CameraIcon data-icon="inline-start" weight="bold" />
          Scan receipt
        </PhotoButton>
        <Button
          aria-expanded={isDescribing}
          onClick={() => {
            setIsDescribing(!isDescribing);
            setMessage(null);
          }}
          size="lg"
          variant="secondary"
        >
          <SparkleIcon data-icon="inline-start" weight="bold" />
          Describe it
        </Button>
      </div>

      {isDescribing ? (
        <div className="flex flex-col gap-3 rounded-[2rem] bg-card p-4">
          <Textarea
            aria-label="Describe the expense"
            autoFocus
            className="min-h-20 rounded-xl bg-background px-4 py-3 text-base"
            maxLength={MAX_TEXT}
            onChange={(event) => setText(event.currentTarget.value)}
            ref={box}
            placeholder={`Dinner 2400 paid by ${members.find(({ id }) => id !== meId)?.name ?? "me"}, split with everyone`}
            value={text}
          />
          <div className="flex gap-2">
            {speech === "none" ? null : (
              <Button onClick={stop ?? listen} variant={stop ? "destructive" : "outline"}>
                {stop ? (
                  <StopIcon data-icon="inline-start" weight="fill" />
                ) : (
                  <MicrophoneIcon data-icon="inline-start" weight="bold" />
                )}
                {stop ? "Stop" : "Speak"}
              </Button>
            )}
            <Button className="flex-1" disabled={!canFillIn} onClick={fillIn}>
              Fill in
            </Button>
          </div>
          {speech === "remote" ? (
            <p className="text-sm text-muted-foreground">
              Speaking sends the sound to your browser’s maker, who turns it into text.
            </p>
          ) : null}
        </div>
      ) : null}

      {message ? (
        <Alert variant={message.isBad ? "destructive" : "default"}>
          <AlertTitle>{message.text}</AlertTitle>
        </Alert>
      ) : null}
    </div>
  );
};
