import type { DefaultSplit, ExpenseRow, GroupRow, RecurringRow } from "@/db/schema";

import { lookOf, placeOf, type OwnCategory } from "@/lib/categories";
import type { Frequency } from "@/lib/dates";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import {
  allocate,
  convert,
  splitEqually,
  splitItems,
  swapRefund,
  type Amounts,
  type Item,
} from "@/lib/money/split";
import type { ExpenseData, MoneyData } from "@/lib/ops";

export type SplitMode = MoneyData["splitMode"];
type Typed = Record<string, string>;

export interface DraftItem {
  amount: string;
  /** Only for React, so rows keep their focus while others are removed. */
  key: string;
  members: string[];
  name: string;
}

/** The expense form, exactly as typed. `finishDraft` turns it into money. */
export interface Draft {
  amount: string;
  category: string;
  currency: string;
  date: string;
  exact: Typed;
  /** Who shares it when the split is equal. */
  included: string[];
  items: DraftItem[];
  /** For a refund, `payer` and `paid` say who got the money. */
  kind: "expense" | "refund";
  notes: string;
  /** What each person paid, used only when `payer` is null. */
  paid: Typed;
  payer: string | null;
  percent: Typed;
  /** How much of the group's currency one unit of `currency` buys. */
  rate: string;
  repeat: Frequency | "never";
  shares: Typed;
  splitMode: SplitMode;
  /** Empty when only the main category is picked. */
  sub: string;
  title: string;
}

export const newDraft = (options: {
  currency: string;
  date: string;
  members: string[];
  payer: string;
}): Draft => ({
  amount: "",
  category: "general",
  currency: options.currency,
  date: options.date,
  exact: {},
  included: options.members,
  items: [],
  kind: "expense",
  notes: "",
  paid: {},
  payer: options.payer,
  percent: {},
  rate: "",
  repeat: "never",
  shares: Object.fromEntries(options.members.map((id) => [id, "1"])),
  splitMode: "equal",
  sub: "",
  title: "",
});

const typed = (amounts: Amounts, digits: number): Typed =>
  Object.fromEntries(Object.entries(amounts).map(([id, part]) => [id, unitsToText(part, digits)]));

/**
 * How a new expense starts in a group with a usual split. Without someone who has left, percentages
 * no longer add up, so it is null and the expense starts equal.
 */
export const usualSplit = (
  { mode, weights }: DefaultSplit,
  members: string[],
): Partial<Draft> | null => {
  const here = Object.fromEntries(Object.entries(weights).filter(([id]) => members.includes(id)));
  const count = Object.keys(here).length;
  if (count === 0 || (mode === "percent" && count < Object.keys(weights).length)) return null;
  if (mode === "equal") return { included: Object.keys(here), splitMode: mode };
  return { [mode]: typed(here, 2), splitMode: mode };
};

/** Tells whether two splits are the same, whatever order their people are in. */
export const splitKey = ({ mode, weights }: DefaultSplit) =>
  JSON.stringify([mode, Object.entries(weights).toSorted(([a], [b]) => (a < b ? -1 : 1))]);

/** What `usualSplit` needs to start like this one. Null for the ways that only fit one expense. */
export const splitToKeep = (
  { included, splitMode }: Draft,
  money: MoneyData,
): DefaultSplit | null => {
  if (splitMode === "equal") {
    return { mode: splitMode, weights: Object.fromEntries(included.map((id) => [id, 1])) };
  }
  if (splitMode !== "percent" && splitMode !== "shares") return null;
  return { mode: splitMode, weights: money.weights ?? {} };
};

export const newItem = (item: Partial<Omit<DraftItem, "key">> = {}): DraftItem => ({
  amount: "",
  key: crypto.randomUUID(),
  members: [],
  name: "",
  ...item,
});

const plainRate = (rate: number) => rate.toFixed(10).replace(/\.?0+$/, "");

/** The rate an expense was saved with, worked back from its two totals. */
export const savedRate = (
  row: Pick<MoneyData, "amount" | "currency" | "groupAmount">,
  to: string,
) =>
  row.currency === to
    ? ""
    : plainRate(
        Number(
          (
            row.groupAmount /
            10 ** currencyDigits(to) /
            (row.amount / 10 ** currencyDigits(row.currency))
          ).toPrecision(7),
        ),
      );

/** `rates` says how much of each currency one euro buys. */
export const crossRate = (rates: Record<string, number>, from: string, to: string) => {
  const [a, b] = [rates[from], rates[to]];
  return a && b ? plainRate(Number((b / a).toPrecision(7))) : null;
};

export const draftOf = (
  saved: ExpenseRow | RecurringRow,
  { categories, currency: groupCurrency }: Pick<GroupRow, "categories" | "currency">,
): Draft => {
  const row = swapRefund(saved);
  const digits = currencyDigits(row.currency);
  const payers = Object.keys(row.paid).filter((id) => row.paid[id]);
  const mode = row.splitMode;
  return {
    amount: unitsToText(row.amount, digits),
    ...placeOf(row, categories),
    currency: row.currency,
    date: "date" in row ? row.date : row.nextDate,
    exact: mode === "exact" ? typed(row.owed, digits) : {},
    included: Object.keys(row.owed),
    items: (row.items ?? []).map((item) =>
      newItem({ ...item, amount: unitsToText(item.amount, digits) }),
    ),
    kind: row.kind === "refund" ? "refund" : "expense",
    notes: row.notes,
    paid: payers.length > 1 ? typed(row.paid, digits) : {},
    payer: payers.length === 1 ? (payers[0] ?? null) : null,
    percent: mode === "percent" ? typed(row.weights ?? {}, 2) : {},
    rate: savedRate(row, groupCurrency),
    repeat: "frequency" in row ? row.frequency : "never",
    shares:
      mode === "shares"
        ? typed(row.weights ?? {}, 2)
        : Object.fromEntries(Object.keys(row.owed).map((id) => [id, "1"])),
    splitMode: mode,
    title: row.title,
  };
};

export type Problem = { field: "amount" | "paid" | "rate" | "split"; message: string };

const sum = (amounts: Amounts) => Object.values(amounts).reduce((all, part) => all + part, 0);

/** Drops empty boxes. Null when one holds something that isn't a number. */
const readAll = (boxes: Typed, digits: number): Amounts | null => {
  const amounts: Amounts = {};
  for (const [id, text] of Object.entries(boxes)) {
    if (text.trim() === "") continue;
    const units = parseUnits(text, digits);
    if (units === null) return null;
    if (units > 0) amounts[id] = units;
  }
  return amounts;
};

const problem = (field: Problem["field"], message: string) => ({
  money: null,
  problem: { field, message },
});

/** What is left to hand out, or null when it matches. */
const difference = (amounts: Amounts, total: number, show: (part: number) => string) => {
  const left = total - sum(amounts);
  if (left === 0) return null;
  return left > 0 ? `${show(left)} left to assign` : `${show(-left)} too much`;
};

/** Works out who paid and who owes what, or the first thing that still needs fixing. */
export const finishDraft = (
  draft: Draft,
  groupCurrency: string,
  original?: Pick<MoneyData, "amount" | "currency" | "groupAmount">,
  own?: OwnCategory[],
): { money: MoneyData; problem: null } | { money: null; problem: Problem } => {
  const digits = currencyDigits(draft.currency);
  const show = (part: number) => formatMoney(part, draft.currency);
  const amount = parseUnits(draft.amount, digits);
  if (!amount) return problem("amount", "Enter an amount");

  let groupAmount = amount;
  if (draft.currency !== groupCurrency) {
    const isUntouched =
      original?.amount === amount &&
      original.currency === draft.currency &&
      savedRate(original, groupCurrency) === draft.rate;
    const rate = draft.rate.replace(",", ".");
    if (!/^\d{1,9}(\.\d{1,10})?$/.test(rate) || Number(rate) === 0) {
      return problem("rate", "Enter an exchange rate");
    }
    groupAmount = isUntouched
      ? original.groupAmount
      : Math.max(1, convert(amount, rate, digits, currencyDigits(groupCurrency)));
  }

  const paid = draft.payer ? { [draft.payer]: amount } : readAll(draft.paid, digits);
  const isRefund = draft.kind === "refund";
  if (!paid) return problem("paid", "One of the amounts per person isn’t a number");
  const unpaid = difference(paid, amount, show);
  if (unpaid) return problem("paid", `${isRefund ? "Who got it" : "Who paid"}: ${unpaid}`);

  let owed: Amounts;
  let weights: Amounts | null = null;
  let items: Item[] | null = null;
  switch (draft.splitMode) {
    case "equal":
      if (draft.included.length === 0) return problem("split", "Pick who shares this");
      owed = splitEqually(amount, draft.included);
      break;
    case "exact": {
      const parts = readAll(draft.exact, digits);
      if (!parts) return problem("split", "One of the shares isn’t a number");
      const left = difference(parts, amount, show);
      if (left) return problem("split", left);
      owed = parts;
      break;
    }
    case "percent": {
      weights = readAll(draft.percent, 2);
      if (!weights) return problem("split", "One of the percentages isn’t a number");
      const left = difference(weights, 10_000, (part) => `${unitsToText(part, 2)}%`);
      if (left) return problem("split", left);
      owed = allocate(amount, weights);
      break;
    }
    case "shares":
      weights = readAll(draft.shares, 2);
      if (!weights) return problem("split", "One of the shares isn’t a number");
      if (sum(weights) === 0) return problem("split", "Give someone at least one share");
      owed = allocate(amount, weights);
      break;
    case "items": {
      items = [];
      for (const { amount: text, members, name } of draft.items) {
        if (text.trim() === "" && name.trim() === "") continue;
        const label = name.trim() || "Item";
        const price = parseUnits(text, digits);
        if (price === null) return problem("split", `Enter a price for “${label}”`);
        if (price > 0 && members.length === 0) return problem("split", `Who had “${label}”?`);
        items.push({ amount: price, members, name: label });
      }
      if (items.every((item) => item.amount === 0))
        return problem("split", "Add at least one item");
      owed = splitItems(amount, items);
      break;
    }
  }

  return {
    money: swapRefund({
      amount,
      category: draft.category,
      currency: draft.currency,
      groupAmount,
      items,
      kind: draft.kind,
      notes: draft.notes.trim(),
      owed,
      paid,
      splitMode: draft.splitMode,
      sub: draft.sub,
      title: draft.title.trim() || (isRefund ? "Refund" : lookOf(draft, own).label),
      weights,
    }),
    problem: null,
  };
};

/** Money handed over from one person to another. */
export const paymentData = (payment: {
  amount: number;
  currency: string;
  date: string;
  from: string;
  notes?: string;
  to: string;
}): ExpenseData => {
  const money: MoneyData = {
    amount: payment.amount,
    category: "general",
    currency: payment.currency,
    groupAmount: payment.amount,
    items: null,
    kind: "payment",
    notes: payment.notes ?? "",
    owed: { [payment.to]: payment.amount },
    paid: { [payment.from]: payment.amount },
    splitMode: "exact",
    title: "Payment",
    weights: null,
  };
  return { ...money, date: payment.date };
};
