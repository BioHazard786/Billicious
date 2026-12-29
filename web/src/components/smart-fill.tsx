import { CameraIcon, MicrophoneIcon, SparkleIcon, StopIcon } from "@phosphor-icons/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useRef, useState } from "react";

import Thinking from "@/components/cats/thinking";
import { SHORTCUTS } from "@/components/shortcut";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { readReceipt, readSentence, type Result, type Step } from "@/lib/ai";
import { fillFrom } from "@/lib/ai/reading";
import { startListening, speechSupport } from "@/lib/ai/speech";
import { today } from "@/lib/dates";
import type { Draft } from "@/lib/draft";
import type { Member } from "@/lib/store/store";
import { cn } from "@/lib/utils";

const WORKING: Record<Step, string> = {
  photo: "Reading the photo on this device. The first time takes longer.",
  thinking: "Working out the expense…",
};

/** Fills in the form from a receipt or a sentence. Never saves anything by itself. */
export const SmartFill = ({
  currency,
  meId,
  members,
  onFill,
}: {
  currency: string;
  meId: string;
  members: Member[];
  onFill: (part: Partial<Draft>) => void;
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

  const run = async (from: "photo" | "text", read: () => Promise<Result>) => {
    setMessage(null);
    try {
      const { note, reading } = await read();
      if (!isOpen.current) return;
      const part = fillFrom(reading, { currency, meId, people: members, today: today() });
      if (!part.amount) {
        setMessage({
          isBad: true,
          text:
            from === "photo"
              ? "No amounts found in that photo. Try again with more light, straight from above."
              : "Say how much it was, such as “Dinner 2400 paid by me”.",
        });
        return;
      }
      onFill(part);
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
        text: navigator.onLine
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

  const canFillIn = isDescribing && !step && text.trim() !== "" && stop === null;
  const fillIn = () => {
    setStep("thinking");
    void run("text", () => readSentence(text.trim(), context));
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
        <label
          className={cn(
            buttonVariants({ size: "lg", variant: "secondary" }),
            "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          )}
        >
          <CameraIcon data-icon="inline-start" weight="bold" />
          Scan receipt
          <input
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              // Lets the same photo be picked again.
              event.currentTarget.value = "";
              if (file) void run("photo", () => readReceipt(file, context, setStep));
            }}
            type="file"
          />
        </label>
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
            maxLength={500}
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
