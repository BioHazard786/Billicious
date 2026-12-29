import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { CurrencySelect } from "@/components/currency-select";
import { CategoryCircle } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { Page, TopBar } from "@/components/page";
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import { SmartFill } from "@/components/smart-fill";
import { SplitEditor } from "@/components/split-editor";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { CATEGORIES, type Category } from "@/lib/categories";
import { guessCategory } from "@/lib/csv";
import { nextOccurrence, today } from "@/lib/dates";
import { crossRate, draftOf, finishDraft, newDraft, type Draft } from "@/lib/draft";
import { formatMoney } from "@/lib/money/format";
import { loadRates } from "@/lib/rates";
import { showDate } from "@/lib/show-date";
import { saveExpense, saveRule } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";
import type { Expense, Recurring } from "@/lib/store/store";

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
  const navigate = useNavigate();
  const { active, group, me, members } = useCurrentGroup();
  const saved = before ?? rule;
  // Editing starts from what is saved now. If it changes meanwhile, saving reports the conflict.
  const [original] = useState(saved);
  const [draft, setDraft] = useState<Draft>(() =>
    saved
      ? draftOf(saved, group.currency)
      : newDraft({
          currency: group.currency,
          date: today(),
          members: active.map((member) => member.id),
          payer: me.id,
        }),
  );
  const [rateNote, setRateNote] = useState("");
  const [rateIsMine, setRateIsMine] = useState(Boolean(saved));
  const [isCategoryMine, setIsCategoryMine] = useState(Boolean(saved));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const form = useRef<HTMLFormElement>(null);
  useHotkey(SHORTCUTS.save, () => form.current?.requestSubmit(), {
    enabled: !busy,
    meta: { name: "Save" },
  });

  const change = (part: Partial<Draft>) => setDraft((now) => ({ ...now, ...part }));
  const isForeign = draft.currency !== group.currency;
  const { money, problem } = finishDraft(draft, group.currency, original);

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
      toast.add({ title: original ? "Changes saved" : "Expense added", type: "success" });
      await navigate({
        params: { groupId: group.id },
        replace: true,
        to: rule ? "/groups/$groupId/settings" : "/groups/$groupId",
      });
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  const title = rule ? "Repeating expense" : original ? "Edit expense" : "Add expense";
  return (
    <Page narrow>
      <TopBar
        back={
          before
            ? {
                params: { expenseId: before.id, groupId: group.id },
                to: "/groups/$groupId/expenses/$expenseId",
              }
            : {
                params: { groupId: group.id },
                to: rule ? "/groups/$groupId/settings" : "/groups/$groupId",
              }
        }
        close
        title={title}
      />

      <form className="mt-6 pb-32" noValidate onSubmit={submit} ref={form}>
        <FieldGroup className="gap-7">
          {original ? null : (
            <SmartFill
              currency={draft.currency}
              meId={me.id}
              members={people}
              onFill={(part) => {
                setRateIsMine(false);
                setIsCategoryMine(false);
                change({ ...part, rate: "" });
              }}
            />
          )}
          <div className="@container rounded-[2rem] bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-semibold" htmlFor="amount">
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
            <input
              aria-invalid={tried && problem?.field === "amount"}
              autoComplete="off"
              autoFocus={!original}
              className="mt-2 w-full min-w-0 bg-transparent type-display tabular-nums outline-none placeholder:text-muted-foreground/40"
              id="amount"
              inputMode="decimal"
              onChange={(event) => change({ amount: event.currentTarget.value })}
              placeholder="0"
              style={{ fontSize: `min(4.5rem, ${130 / Math.max(5, draft.amount.length)}cqw)` }}
              value={draft.amount}
            />
            {isForeign ? (
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-4 text-sm">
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
          </div>

          <Field>
            <FieldLabel htmlFor="title">What was it for?</FieldLabel>
            <Input
              autoComplete="off"
              id="title"
              maxLength={120}
              onChange={(event) => {
                const title = event.currentTarget.value;
                change(isCategoryMine ? { title } : { category: guessCategory(title), title });
              }}
              placeholder={CATEGORIES[draft.category].label}
              value={draft.title}
            />
          </Field>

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

          <div className="grid gap-5 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="payer">Paid by</FieldLabel>
              <NativeSelect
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
            </Field>
            <Field>
              <FieldLabel htmlFor="date">{rule ? "Next on" : "Date"}</FieldLabel>
              <Input
                id="date"
                min={rule ? today() : "2000-01-01"}
                onChange={(event) => {
                  if (event.currentTarget.value) change({ date: event.currentTarget.value });
                }}
                type="date"
                value={draft.date}
              />
            </Field>
            {before ? null : (
              <Field>
                <FieldLabel htmlFor="repeat">Repeat</FieldLabel>
                <NativeSelect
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
              </Field>
            )}
          </div>

          {draft.payer === null ? (
            <FieldSet className="gap-3">
              <FieldLegend className="mb-3" variant="label">
                How much each person paid
              </FieldLegend>
              <div className="grid grid-cols-2 gap-3">
                {people.map((member) => (
                  <Field key={member.id}>
                    <FieldLabel
                      className="font-normal text-muted-foreground"
                      htmlFor={`paid-${member.id}`}
                    >
                      {member.id === me.id ? "You" : member.name}
                    </FieldLabel>
                    <Input
                      className="tabular-nums"
                      id={`paid-${member.id}`}
                      inputMode="decimal"
                      onChange={(event) =>
                        change({ paid: { ...draft.paid, [member.id]: event.currentTarget.value } })
                      }
                      placeholder="0"
                      value={draft.paid[member.id] ?? ""}
                    />
                  </Field>
                ))}
              </div>
            </FieldSet>
          ) : null}

          <section>
            <h2 className="mb-3 text-sm font-medium">Split</h2>
            <SplitEditor
              draft={draft}
              meId={me.id}
              members={people}
              onChange={change}
              owed={money?.owed ?? null}
            />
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
            {draft.repeat === "never" || rule ? null : (
              <FieldDescription>
                The next one is added by itself on{" "}
                {showDate(
                  nextOccurrence(
                    draft.date,
                    draft.repeat,
                    draft.date > today() ? draft.date : today(),
                  ),
                )}
                . Change or stop it in the group’s settings.
              </FieldDescription>
            )}
          </Field>
        </FieldGroup>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 backdrop-blur-xl">
          <div className="mx-auto flex max-w-xl flex-col gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
            {failure ? (
              <Alert variant="destructive">
                <AlertTitle>{failure}</AlertTitle>
              </Alert>
            ) : problem && (tried || problem.field === "paid" || problem.field === "split") ? (
              <p
                className={
                  tried
                    ? "text-center text-sm font-medium text-destructive"
                    : "text-center text-sm text-muted-foreground"
                }
                role="status"
              >
                {problem.message}
              </p>
            ) : null}
            <Button
              aria-keyshortcuts="Control+Enter Meta+Enter"
              disabled={busy}
              size="lg"
              type="submit"
            >
              {original ? "Save changes" : "Add expense"}
              <Shortcut className="bg-forest/10 text-current" name="save" />
            </Button>
          </div>
        </div>
      </form>
    </Page>
  );
};
