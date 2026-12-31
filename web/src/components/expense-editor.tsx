import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useRef, useState } from "react";

import { AmountInput } from "@/components/amount-input";
import { Segments } from "@/components/choices";
import { CurrencySelect } from "@/components/currency-select";
import { EntityAvatar } from "@/components/entity-avatar";
import { CategoryCircle } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { Receipt, ReceiptLine, lineInput, lineSelect } from "@/components/receipt";
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import { SmartFill } from "@/components/smart-fill";
import { SplitEditor } from "@/components/split-editor";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { TO_KEEP, preparePhoto } from "@/lib/ai/photo";
import { describeError } from "@/lib/api";
import { CATEGORIES, type Category } from "@/lib/categories";
import { useConfig } from "@/lib/config";
import { guessCategory } from "@/lib/csv";
import { nextOccurrence, today } from "@/lib/dates";
import {
  crossRate,
  draftOf,
  finishDraft,
  newDraft,
  splitKey,
  splitToKeep,
  usualSplit,
  type Draft,
} from "@/lib/draft";
import { formatMoney } from "@/lib/money/format";
import { swapRefund } from "@/lib/money/split";
import { loadRates } from "@/lib/rates";
import { showDate } from "@/lib/show-date";
import { saveExpense, saveRule, updateGroup } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";
import type { Expense, Group, Recurring } from "@/lib/store/store";

const REPEATS: { label: string; value: Draft["repeat"] }[] = [
  { label: "Never", value: "never" },
  { label: "Every week", value: "weekly" },
  { label: "Every month", value: "monthly" },
  { label: "Every year", value: "yearly" },
];

const SEVERAL = "several";

/** Adds an expense, or changes a saved one or a repeating rule. */
export const ExpenseEditor = ({ before, rule }: { before?: Expense; rule?: Recurring }) => {
  const store = useStore();
  const { active, group, me, members } = useCurrentGroup();
  const leave = useLeave({
    params: { groupId: group.id },
    to: rule ? "/groups/$groupId/settings" : "/groups/$groupId",
  });
  const saved = before ?? rule;
  // Editing starts from what is saved now. If it changes meanwhile, saving reports the conflict.
  const [original] = useState(saved);
  const everyone = active.map((member) => member.id);
  const [usual] = useState(() =>
    saved || !group.defaultSplit ? undefined : usualSplit(group.defaultSplit, everyone),
  );
  const [draft, setDraft] = useState<Draft>(() =>
    saved
      ? draftOf(saved, group.currency)
      : {
          ...newDraft({
            currency: group.currency,
            date: today(),
            members: everyone,
            payer: me.id,
          }),
          ...usual,
        },
  );
  const [rateNote, setRateNote] = useState("");
  const [rateIsMine, setRateIsMine] = useState(Boolean(saved));
  const [isCategoryMine, setIsCategoryMine] = useState(Boolean(saved));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const { photos } = useConfig();
  const [scan, setScan] = useState<File | null>(null);
  const [keepsScan, setKeepsScan] = useState(false);

  const form = useRef<HTMLFormElement>(null);
  useHotkey(SHORTCUTS.save, () => form.current?.requestSubmit(), {
    enabled: !busy,
    meta: { name: "Save" },
  });

  const change = (part: Partial<Draft>) => setDraft((now) => ({ ...now, ...part }));
  const isRefund = draft.kind === "refund";
  const isForeign = draft.currency !== group.currency;
  const { money, problem } = finishDraft(draft, group.currency, original);

  const net = (money?.paid[me.id] ?? 0) - (money?.owed[me.id] ?? 0);

  const equal: Group["defaultSplit"] = {
    mode: "equal",
    weights: Object.fromEntries(everyone.map((id) => [id, 1])),
  };
  const split = money && !original ? splitToKeep(draft, money) : null;
  const canKeepSplit = split && splitKey(split) !== splitKey(group.defaultSplit ?? equal);
  const keepSplit = async () => {
    if (!split) return;
    const isPlain = splitKey(split) === splitKey(equal);
    try {
      await updateGroup(store, group.id, { defaultSplit: isPlain ? null : split });
      toast.add({ title: "New expenses here start with this split", type: "success" });
    } catch (error) {
      toast.add({ title: describeError(error), type: "error" });
    }
  };

  // Someone who left still belongs in the expenses they were part of.
  const people = [...members.values()].filter(
    (member) =>
      active.includes(member) ||
      (original && (member.id in original.paid || member.id in original.owed)),
  );
  people.sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id));

  useEffect(() => {
    if (!isForeign || rateIsMine) return;
    let isCurrent = true;
    setRateNote("Getting the rate…");
    void loadRates(draft.date).then((day) => {
      if (!isCurrent) return;
      const rate = day && crossRate(day.rates, draft.currency, group.currency);
      setRateNote(
        rate ? `Rate from ${showDate(day.date)}` : "No rate found. Enter the one you paid.",
      );
      setDraft((now) => ({ ...now, rate: rate ?? "" }));
    });
    return () => {
      isCurrent = false;
    };
  }, [draft.currency, draft.date, group.currency, isForeign, rateIsMine]);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTried(true);
    if (!money) return;
    setBusy(true);
    setFailure("");
    try {
      if (rule && original && "nextDate" in original && draft.repeat !== "never") {
        const isSameSeries =
          draft.date === original.nextDate && draft.repeat === original.frequency;
        await saveRule(store, original, {
          ...money,
          frequency: draft.repeat,
          nextDate: draft.date,
          startDate: isSameSeries ? original.startDate : draft.date,
        });
      } else {
        const from = draft.date > today() ? draft.date : today();
        await saveExpense(
          store,
          group.id,
          { ...money, date: draft.date },
          {
            before: original as Expense | undefined,
            photo: scan && keepsScan ? await preparePhoto(scan, TO_KEEP) : undefined,
            repeat:
              draft.repeat === "never"
                ? undefined
                : {
                    frequency: draft.repeat,
                    nextDate: nextOccurrence(draft.date, draft.repeat, from),
                  },
          },
        );
      }
      toast.add({
        title: original ? "Changes saved" : isRefund ? "Refund added" : "Expense added",
        type: "success",
      });
      leave();
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  const noun = isRefund ? "refund" : "expense";
  const title = rule ? "Repeating expense" : `${original ? "Edit" : "Add"} ${noun}`;
  const question = isRefund ? "What was refunded?" : "What was it for?";
  return (
    <Page narrow>
      <BackBar isForm leave={leave} title={title} />

      <form noValidate onSubmit={submit} ref={form}>
        <FieldGroup className="gap-7">
          {original ? null : (
            <SmartFill
              currency={draft.currency}
              meId={me.id}
              members={people}
              onFill={(part, photo) => {
                setScan(photo);
                setRateIsMine(false);
                setIsCategoryMine(false);
                change({ ...part, rate: "" });
              }}
            />
          )}
          {scan && photos ? (
            <Field className="rounded-3xl bg-card p-4" orientation="horizontal">
              <FieldContent>
                <FieldLabel className="text-base font-semibold" htmlFor="keep-photo">
                  Keep the photo
                </FieldLabel>
                <FieldDescription id="keep-photo-hint">
                  Everyone in the group can then see it. Otherwise it isn’t saved anywhere.
                </FieldDescription>
              </FieldContent>
              <Switch
                aria-describedby="keep-photo-hint"
                checked={keepsScan}
                id="keep-photo"
                onCheckedChange={setKeepsScan}
              />
            </Field>
          ) : null}
          {rule ? null : (
            <Segments
              label="Kind"
              // A refund never repeats.
              onChange={(kind) => change(kind === "refund" ? { kind, repeat: "never" } : { kind })}
              options={[
                { label: "Expense", value: "expense" },
                { label: "Refund", value: "refund" },
              ]}
              value={draft.kind}
            />
          )}
          <Receipt className="@container">
            <div className="flex items-center justify-between gap-3">
              <label className="font-semibold" htmlFor="amount">
                Amount
              </label>
              {/* The list has full names, but only the code fits here. */}
              <div className="relative w-24">
                <CurrencySelect
                  aria-label="Currency"
                  className="[&>select]:h-10 [&>select]:rounded-full [&>select]:bg-background [&>select]:text-transparent"
                  onChange={(event) => {
                    setRateIsMine(false);
                    change({ currency: event.currentTarget.value, rate: "" });
                  }}
                  value={draft.currency}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold"
                >
                  {draft.currency}
                </span>
              </div>
            </div>
            <AmountInput
              aria-invalid={tried && problem?.field === "amount"}
              autoFocus={!original}
              className="mt-3 mb-4"
              onChange={(amount) => change({ amount })}
              value={draft.amount}
            />
            {isForeign ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-dashed border-input/60 py-3 text-sm">
                <label htmlFor="rate">1 {draft.currency} =</label>
                <Input
                  className="h-10 w-32 bg-background px-3 tabular-nums"
                  id="rate"
                  inputMode="decimal"
                  onChange={(event) => {
                    setRateIsMine(true);
                    setRateNote("");
                    change({ rate: event.currentTarget.value });
                  }}
                  value={draft.rate}
                />
                {group.currency}
                <span className="basis-full text-muted-foreground tabular-nums">
                  {money ? `${formatMoney(money.groupAmount, group.currency)} in this group. ` : ""}
                  {rateNote}
                </span>
              </div>
            ) : null}
            <div className="flex items-center gap-3 border-t border-dashed border-input/60 py-3">
              <CategoryCircle category={draft.category} />
              <Input
                aria-label={question}
                autoComplete="off"
                className="bg-transparent! px-3 font-semibold not-focus:border-transparent"
                maxLength={120}
                onChange={(event) => {
                  const title = event.currentTarget.value;
                  change(isCategoryMine ? { title } : { category: guessCategory(title), title });
                }}
                placeholder={question}
                value={draft.title}
              />
            </div>
            <ReceiptLine htmlFor="payer" label={isRefund ? "Money went to" : "Paid by"}>
              <NativeSelect
                className={lineSelect}
                id="payer"
                onChange={(event) => {
                  const { value } = event.currentTarget;
                  change({ payer: value === SEVERAL ? null : value });
                }}
                value={draft.payer ?? SEVERAL}
              >
                {people.map((member) => (
                  <NativeSelectOption key={member.id} value={member.id}>
                    {member.id === me.id ? "You" : member.name}
                  </NativeSelectOption>
                ))}
                <NativeSelectOption value={SEVERAL}>Several people</NativeSelectOption>
              </NativeSelect>
            </ReceiptLine>
            {draft.payer === null ? (
              <fieldset className="pb-3">
                <legend className="sr-only">
                  How much each person {isRefund ? "got" : "paid"}
                </legend>
                {people.map((member) => (
                  <div className="flex items-center gap-3 py-1" key={member.id}>
                    <EntityAvatar
                      className="size-8"
                      id={member.userId ?? member.id}
                      image={member.image}
                    />
                    <label className="min-w-0 flex-1 truncate" htmlFor={`paid-${member.id}`}>
                      {member.id === me.id ? "You" : member.name}
                    </label>
                    <Input
                      className="h-10 w-28 bg-background px-3 text-right tabular-nums"
                      id={`paid-${member.id}`}
                      inputMode="decimal"
                      onChange={(event) =>
                        change({ paid: { ...draft.paid, [member.id]: event.currentTarget.value } })
                      }
                      placeholder="0"
                      value={draft.paid[member.id] ?? ""}
                    />
                  </div>
                ))}
              </fieldset>
            ) : null}
            <ReceiptLine htmlFor="date" label={rule ? "Next on" : "Date"}>
              <Input
                className={lineInput}
                id="date"
                min={rule ? today() : "2000-01-01"}
                onChange={(event) => {
                  if (event.currentTarget.value) change({ date: event.currentTarget.value });
                }}
                type="date"
                value={draft.date}
              />
            </ReceiptLine>
            {before || isRefund ? null : (
              <ReceiptLine htmlFor="repeat" label="Repeat">
                <NativeSelect
                  className={lineSelect}
                  id="repeat"
                  onChange={(event) =>
                    change({ repeat: event.currentTarget.value as Draft["repeat"] })
                  }
                  value={draft.repeat}
                >
                  {REPEATS.filter(({ value }) => !rule || value !== "never").map(
                    ({ label, value }) => (
                      <NativeSelectOption key={value} value={value}>
                        {label}
                      </NativeSelectOption>
                    ),
                  )}
                </NativeSelect>
              </ReceiptLine>
            )}
            {draft.repeat === "never" || rule ? null : (
              <p className="pb-2 text-sm text-muted-foreground">
                The next one is added by itself on{" "}
                {showDate(
                  nextOccurrence(
                    draft.date,
                    draft.repeat,
                    draft.date > today() ? draft.date : today(),
                  ),
                )}
                . Change or stop it in the group’s settings.
              </p>
            )}
          </Receipt>

          <FieldSet className="gap-3">
            <FieldLegend className="mb-3" variant="label">
              Category
            </FieldLegend>
            <div className="grid grid-cols-5 gap-x-1 gap-y-3 sm:grid-cols-9">
              {Object.entries(CATEGORIES).map(([key, { label }]) => (
                <label
                  className="flex flex-col items-center gap-1.5 text-center text-xs text-muted-foreground has-checked:font-semibold has-checked:text-foreground [&:has(:checked)>span:first-of-type]:ring-2 [&:has(:checked)>span:first-of-type]:ring-foreground [&:has(:checked)>span:first-of-type]:ring-offset-2 [&:has(:checked)>span:first-of-type]:ring-offset-background [&:has(:focus-visible)>span:first-of-type]:outline-3 [&:has(:focus-visible)>span:first-of-type]:outline-ring/60"
                  key={key}
                >
                  <input
                    checked={draft.category === key}
                    className="sr-only"
                    name="category"
                    onChange={() => {
                      setIsCategoryMine(true);
                      change({ category: key as Category });
                    }}
                    type="radio"
                  />
                  <CategoryCircle category={key} />
                  {label}
                </label>
              ))}
            </div>
          </FieldSet>

          <section>
            <h2 className="mb-3 text-xl font-semibold tracking-tight">Split</h2>
            {usual === null ? (
              <p className="mb-3 text-sm text-muted-foreground">
                Someone in this group’s usual split has left, so this starts equal.
              </p>
            ) : null}
            <SplitEditor
              draft={draft}
              meId={me.id}
              members={people}
              onChange={change}
              owed={money ? swapRefund(money).owed : null}
            />
            {canKeepSplit ? (
              <Button className="mt-2" onClick={keepSplit} size="sm" variant="secondary">
                Use this split every time
              </Button>
            ) : null}
          </section>

          <Field>
            <FieldLabel htmlFor="notes">Notes</FieldLabel>
            <Textarea
              className="min-h-20 rounded-xl px-4 py-3 text-base"
              id="notes"
              maxLength={1000}
              onChange={(event) => change({ notes: event.currentTarget.value })}
              value={draft.notes}
            />
          </Field>
        </FieldGroup>

        <div className="sticky bottom-0 z-30 -mx-2 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="flex flex-col gap-2 rounded-[2rem] frosted p-2">
            {failure ? (
              <Alert variant="destructive">
                <AlertTitle>{failure}</AlertTitle>
              </Alert>
            ) : problem && (tried || problem.field === "paid" || problem.field === "split") ? (
              <p
                className={
                  tried
                    ? "pt-1.5 text-center text-sm font-medium text-destructive"
                    : "pt-1.5 text-center text-sm"
                }
                role="status"
              >
                {problem.message}
              </p>
            ) : money ? (
              <p className="pt-1.5 text-center text-sm font-medium tabular-nums">
                {net === 0
                  ? "Your balance stays the same"
                  : `You ${isRefund ? (net > 0 ? "get back" : "owe") : net > 0 ? "lend" : "borrow"} ${formatMoney(Math.abs(net), draft.currency)}`}
              </p>
            ) : null}
            <Button
              aria-keyshortcuts="Control+Enter Meta+Enter"
              disabled={busy}
              size="lg"
              type="submit"
            >
              {original ? "Save changes" : `Add ${noun}`}
              <Shortcut className="bg-forest/10 text-current" name="save" />
            </Button>
          </div>
        </div>
      </form>
    </Page>
  );
};
