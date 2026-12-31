import {
  ArrowRightIcon,
  CameraIcon,
  MicrophoneIcon,
  PlusIcon,
  StopIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";

import { CategoryCircle } from "@/components/category-circle";
import Cool from "@/components/cats/cool";
import Thinking from "@/components/cats/thinking";
import { EntityAvatar } from "@/components/entity-avatar";
import { FitAmount } from "@/components/fit-amount";
import { useGroupId } from "@/components/group-context";
import { NewGroup } from "@/components/new-group";
import { OverlayBar, useClose } from "@/components/overlay";
import { PhotoButton } from "@/components/photo-button";
import { MAX_TEXT, WORKING } from "@/components/smart-fill";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { toast } from "@/components/ui/toast";
import { Toggle } from "@/components/ui/toggle";
import { useRate } from "@/hooks/use-rate";
import { SPEECH_NOTE, useSpeech } from "@/hooks/use-speech";
import { readReceipt, whyUnread, MoneyIn, type Step } from "@/lib/ai";
import type { Reading } from "@/lib/ai/reading";
import { isMoneyIn } from "@/lib/ai/rules";
import { knowsWhereSpeechGoes } from "@/lib/ai/speech";
import { describeError } from "@/lib/api";
import { lookOf } from "@/lib/categories";
import { today } from "@/lib/dates";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { parseUnits } from "@/lib/money/parse";
import { activeIn, describeDraft, pickGroup, quickAction, quickDraft } from "@/lib/quick";
import { takeShared } from "@/lib/shared";
import { showDate } from "@/lib/show-date";
import { forgetStart, readStart, startWith } from "@/lib/start-with";
import { deleteExpense, saveExpense } from "@/lib/store/actions";
import {
  friendIn,
  groupTitle,
  useStore,
  useSummaries,
  useTones,
  type GroupSummary,
} from "@/lib/store/hooks";
import type { Store } from "@/lib/store/store";
import { cn } from "@/lib/utils";

/** One box for a whole expense. It is read on this device while it is typed, and never asks a model. */
export const QuickAdd = () => {
  const groups = useSummaries();
  return groups.length > 0 ? <QuickForm groups={groups} /> : <NewGroup isFriend={false} />;
};

/** The last message with "Undo" in it. */
let message: string | undefined;

const added = (store: Store, id: string, title: string) => {
  message = toast.add({
    actionProps: {
      children: "Undo",
      onClick: () => {
        closeMessage();
        const row = store.expenses.get(id);
        if (!row) return;
        deleteExpense(store, row).catch((error: unknown) =>
          toast.add({ title: describeError(error), type: "error" }),
        );
      },
    },
    title,
    type: "success",
  });
};

/** It would lie over the buttons of the next expense. */
const closeMessage = () => {
  if (message) toast.close(message);
  message = undefined;
};

const QuickForm = ({ groups }: { groups: GroupSummary[] }) => {
  const store = useStore();
  const navigate = useNavigate();
  const close = useClose();
  const here = useGroupId();
  const [start] = useState(readStart);
  const [text, setText] = useState(start.text ?? "");
  const [picked, setPicked] = useState<string>();
  const [wantsRefund, setWantsRefund] = useState(start.isRefund);
  const [scanned, setScanned] = useState<{ photo: File; reading: Reading } | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [note, setNote] = useState<{ isBad: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const isOpen = useRef(true);
  /** At once, where `busy` waits for the next drawing. Two quick taps must add one expense. */
  const isSaving = useRef(false);
  /** What stood in the box before someone spoke. */
  const before = useRef("");
  const speech = useSpeech({
    onFailure: (failure) => setNote({ isBad: true, text: failure }),
    onText: (heard) => setText((before.current + heard).slice(0, MAX_TEXT)),
  });

  // There is at least one group.
  const into = pickGroup(groups, text, { here, picked }) as GroupSummary;
  const { group, me } = into;
  const isRefund = wantsRefund ?? /\brefund(ed)?\b/i.test(text);
  const isIncome = isMoneyIn(text);
  const { draft: read, strangers } = quickDraft(text, into, {
    isRefund,
    scanned: scanned?.reading,
    today: today(),
  });
  const found = useRate(read.currency, group.currency, read.date);
  const draft = { ...read, rate: found.rate };
  const action = quickAction(draft, into, found.isLoading);
  const isReady = action.does !== "wait" && !isIncome;
  const units = parseUnits(draft.amount, currencyDigits(draft.currency)) ?? 0;

  const listen = () => {
    before.current = text ? `${text} ` : "";
    setNote(null);
    speech.listen();
  };

  const scan = async (photo: File) => {
    setNote(null);
    try {
      const read = await readReceipt(
        photo,
        {
          currency: group.currency,
          people: activeIn(into).map(({ name }) => name),
          today: today(),
        },
        setStep,
      );
      if (!isOpen.current) return;
      if (!read.reading.total && read.reading.items.length === 0) {
        setNote({
          isBad: true,
          text: "No amounts found in that photo. Try again with more light, straight from above.",
        });
        return;
      }
      setScanned({ photo, reading: read.reading });
      if (read.note) setNote({ isBad: false, text: read.note });
    } catch (error) {
      console.warn(error);
      if (isOpen.current) setNote({ isBad: true, text: whyUnread(error) });
    } finally {
      setStep(null);
    }
  };

  // What it was opened with: a photo or a refund from the plus button, or something another app shared.
  const begin = useEffectEvent(async () => {
    const shared = start.photo ?? (await takeShared());
    if (shared instanceof File) await scan(shared);
    else if (shared) setText(shared.slice(0, MAX_TEXT));
  });
  useEffect(() => {
    isOpen.current = true;
    forgetStart();
    closeMessage();
    begin().catch(console.warn);
    return () => {
      isOpen.current = false;
    };
  }, []);

  const { support } = speech;
  const speakNow = useEffectEvent(() => {
    // The first time, the note about where the sound goes comes first.
    if (start.speak && (support === "local" || knowsWhereSpeechGoes())) listen();
  });
  useEffect(() => {
    if (support !== "none") speakNow();
  }, [support]);

  const openForm = () => {
    startWith({
      draft: units > 0 ? { ...read, rate: "" } : { kind: read.kind },
      photo: scanned?.photo,
      text: units > 0 ? undefined : text.trim(),
    });
    void navigate({ params: { groupId: group.id }, replace: true, to: "/groups/$groupId/add" });
  };

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving.current || !isReady) return;
    if (action.does === "open") return openForm();
    isSaving.current = true;
    setBusy(true);
    setNote(null);
    try {
      const id = await saveExpense(store, group.id, { ...action.money, date: draft.date });
      added(store, id, `${isRefund ? "Refund" : "Expense"} added to ${groupTitle(into)}`);
      // Stays busy while it slides away, so that a second tap adds nothing.
      close();
    } catch (error) {
      setNote({ isBad: true, text: describeError(error) });
      setBusy(false);
      isSaving.current = false;
    }
  };

  const example = activeIn(into)
    .find(({ id }) => id !== me.id)
    ?.name.split(" ")[0];
  const Cat = isReady ? Cool : Thinking;
  return (
    <>
      <OverlayBar title={isRefund ? "Add refund" : "Add expense"}>
        <Toggle onPressedChange={setWantsRefund} pressed={isRefund} variant="outline">
          Refund
        </Toggle>
      </OverlayBar>
      <form className="flex flex-col gap-4 px-5 pt-1" onSubmit={submit}>
        <InputGroup className="rounded-2xl">
          <InputGroupTextarea
            aria-describedby="quick-result"
            aria-label={isRefund ? "What was refunded" : "What it was for, how much and who with"}
            autoFocus={!start.speak && !start.photo}
            className="max-h-32 min-h-14 px-4 py-3.5 text-lg md:text-lg"
            enterKeyHint="done"
            maxLength={MAX_TEXT}
            onChange={(event) => setText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey) return;
              event.preventDefault();
              // Safari ends the composition before it reports the key, so it needs the old code too.
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              event.currentTarget.form?.requestSubmit();
            }}
            placeholder={`${isRefund ? "Amazon 300" : "Dinner 450"}${example ? ` with ${example}` : ""}`}
            rows={1}
            value={text}
          />
          {support === "none" ? null : (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label={speech.stop ? "Stop listening" : "Speak"}
                className="size-10 [&_svg]:size-5"
                onClick={speech.stop ?? listen}
                size="icon-sm"
                variant={speech.stop ? "destructive" : "secondary"}
              >
                {speech.stop ? <StopIcon weight="fill" /> : <MicrophoneIcon weight="bold" />}
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        {support === "remote" && (start.speak || speech.stop) ? (
          <p className="-mt-2 text-sm text-muted-foreground">{SPEECH_NOTE}</p>
        ) : null}

        <div className="@container relative overflow-hidden rounded-[2rem] bg-lime p-5 text-forest">
          <Cat
            className={cn("absolute right-4 bottom-0 h-24", step && "motion-safe:animate-pulse")}
          />
          <div className="mr-24">
            <div className="@container">
              <FitAmount className={cn(units === 0 && "opacity-40")} size={4}>
                {formatMoney(units, draft.currency)}
              </FitAmount>
            </div>
            <div className="mt-4 flex min-h-12 items-center gap-3" id="quick-result">
              {step ? (
                <p className="font-semibold text-balance">{WORKING[step]}</p>
              ) : speech.stop ? (
                <p className="font-semibold">Listening…</p>
              ) : units > 0 && !isIncome ? (
                <>
                  <CategoryCircle look={lookOf(draft, group.categories)} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {draft.title || lookOf(draft, group.categories).label}
                    </p>
                    <p className="text-sm">
                      {describeDraft(draft, into)}
                      {draft.date === today() ? "" : ` on ${showDate(draft.date)}`}
                    </p>
                  </div>
                </>
              ) : (
                <p className="font-semibold text-balance">Say what, how much and who with.</p>
              )}
            </div>
          </div>
        </div>

        <div className="contents" role="status">
          {isIncome ? (
            <Alert variant="destructive">
              <AlertTitle>{whyUnread(new MoneyIn())}</AlertTitle>
            </Alert>
          ) : note ? (
            <Alert variant={note.isBad ? "destructive" : "default"}>
              <AlertTitle>{note.text}</AlertTitle>
            </Alert>
          ) : units > 0 && strangers.length > 0 ? (
            <Alert>
              <AlertTitle>
                {`Nobody in ${groupTitle(into)} is called ${strangers.map((name) => `“${name}”`).join(" or ")}. Check who shares this.`}
              </AlertTitle>
            </Alert>
          ) : null}
        </div>

        <GroupChips
          chosen={group.id}
          groups={groups}
          onNew={() => {
            startWith({ text });
            void navigate({ replace: true, search: { open: "group" }, to: "." });
          }}
          onPick={setPicked}
        />

        <div className="grid grid-cols-2 gap-3">
          {scanned ? (
            <Button onClick={() => setScanned(null)} variant="secondary">
              <XIcon data-icon="inline-start" weight="bold" />
              Remove photo
            </Button>
          ) : (
            <PhotoButton onPick={(photo) => void scan(photo)}>
              <CameraIcon data-icon="inline-start" weight="bold" />
              Scan
            </PhotoButton>
          )}
          <Button onClick={openForm} variant="secondary">
            More options
            <ArrowRightIcon data-icon="inline-end" weight="bold" />
          </Button>
        </div>
        {/* Stays above the keyboard, so that what it will do is always in view. */}
        <div className="sticky bottom-0 -mx-5 -mt-1 grid bg-background px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Button disabled={busy || !isReady || step !== null} size="lg" type="submit">
            {action.label}
          </Button>
        </div>
      </form>
    </>
  );
};

/** Every group and friend, the last used first. The chosen one wears its color. */
const GroupChips = ({
  chosen,
  groups,
  onNew,
  onPick,
}: {
  chosen: string;
  groups: GroupSummary[];
  onNew: () => void;
  onPick: (id: string) => void;
}) => {
  const tones = useTones();
  const row = useRef<HTMLDivElement>(null);
  // The one that was picked by a name in the text may be out of sight.
  useEffect(() => {
    row.current
      ?.querySelector("[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [chosen]);
  return (
    <div
      aria-label="Who’s it with?"
      className="-mx-5 flex scroll-px-5 gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]"
      ref={row}
      role="group"
    >
      {groups.map((summary) => {
        const { direct, id } = summary.group;
        const friend = direct ? friendIn(summary) : undefined;
        return (
          <Button
            aria-pressed={id === chosen}
            className={cn(
              "pr-4 pl-1.5",
              id === chosen
                ? "tone hover:bg-(--surface) hover:text-current dark:hover:bg-(--surface)"
                : "font-medium",
            )}
            key={id}
            onClick={() => onPick(id)}
            style={{ "--tone": tones.get(id) } as CSSProperties}
            variant={id === chosen ? "ghost" : "outline"}
          >
            {friend ? (
              <EntityAvatar
                className="size-7"
                id={friend.userId ?? friend.id}
                image={friend.image}
              />
            ) : (
              <EntityAvatar className="size-7" id={id} kind="group" />
            )}
            {groupTitle(summary)}
          </Button>
        );
      })}
      <Button aria-label="New group" onClick={onNew} size="icon" variant="outline">
        <PlusIcon weight="bold" />
      </Button>
    </div>
  );
};
