import { addDays } from "@/lib/dates";

import type { ReadRequest, Reading } from "@/lib/ai/reading";

// The first one is Indian grouping, such as 1,00,000.
const AMOUNT = String.raw`\d{1,2}(?:,\d{2})+,\d{3}(?:\.\d{1,2})?|\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
/** The price a line ends with, and what stands before it. */
const PRICED = new RegExp(
  String.raw`^(.*?)(-?)\s*(?:₹|€|£|\$|rs\.?|inr|rp\.?)?\s*(-?)(${AMOUNT})\s*(?:/-)?\s*[a-z]?$`,
  "i",
);
const TOTAL =
  /\b(grand\s*total|total|amount\s*(due|payable)|net\s*(payable|amount)|balance\s*due|to\s*pay)\b/i;
const NOT_TOTAL = /sub\s*-?\s*total|total\s*(item|qty|quantity|disc|tax|sav|gst|vat)|saving/i;
const NOT_ITEM =
  /sub\s*-?\s*t|\b(items?|tax|[csi]?gst(in)?|vat|disc(ount)?|cash|change|card|visa|master(card)?|upi|tip|gratuity|service|rounding|round|qty|date|time|tel|phone|mobile|invoice|bill|receipt|order|table|guests?|token|cashier|pos|payment|paid|tender(ed)?|balance|saving)\b/i;

const CURRENCIES: [RegExp, string][] = [
  [/₹|\brs\b|\binr\b|\brupees?\b|\bgst(in)?\b/i, "INR"],
  [/€|\beur(os?)?\b/i, "EUR"],
  [/£|\bgbp\b|\bpounds?\b/i, "GBP"],
  [/\brp\b|\bidr\b/i, "IDR"],
  // "$" alone could be one of many dollars.
  [/\busd\b|us\$/i, "USD"],
  [/\baed\b|\bdirhams?\b/i, "AED"],
  [/¥|\bjpy\b|\byen\b/i, "JPY"],
];
const currencyIn = (text: string) =>
  CURRENCIES.find(([pattern]) => pattern.test(text))?.[1] ?? null;

const pad = (part: string | number) => String(part).padStart(2, "0");

const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
/** "12 Dec 2026", "30th Dec 26", "12-Dec-26", "12Dec26" and "Dec 12, 2026". */
const NAMED_DATE = new RegExp(
  String.raw`\b(\d{1,2})(?:st|nd|rd|th)?[\s-]*(${MONTHS})[a-z]*[\s,-]*(20\d\d|\d\d)\b(?!:)|\b(${MONTHS})[a-z]*\s*(\d{1,2}),?\s*(20\d\d)\b`,
  "i",
);

const dateIn = (text: string) => {
  const named = NAMED_DATE.exec(text);
  if (named) {
    const month = MONTHS.split("|").indexOf((named[2] ?? named[4] ?? "").toLowerCase()) + 1;
    const year = (named[3] ?? named[6] ?? "").slice(-2);
    return `20${year}-${pad(month)}-${pad(named[1] ?? named[5] ?? "")}`;
  }
  const iso = /\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
  if (iso) return `${iso[1]}-${pad(iso[2] ?? "")}-${pad(iso[3] ?? "")}`;
  const local = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d|\d\d)\b/.exec(text);
  if (!local) return null;
  const [first, second] = [Number(local[1]), Number(local[2])];
  // Most of the world puts the day first. Swap when that can't be.
  const [day, month] = second > 12 ? [second, first] : [first, second];
  return `20${(local[3] ?? "").slice(-2)}-${pad(month)}-${pad(day)}`;
};

const size = (amount: string) =>
  Number(amount.replaceAll(/[.,](?=\d{3}|\d\d,)/g, "").replace(",", "."));

const letters = (text: string) => text.match(/\p{L}/gu)?.length ?? 0;

/** What UPI apps and banks write about a payment. */
const PAYMENT = /\b(debited|utr|upi|vpa|bhim|a\/c)\b|\bpaid to\s*$/im;
/** Money that came in is not an expense. */
export const isMoneyIn = (text: string) =>
  PAYMENT.test(text) &&
  /\b(received|credited)\b/i.test(text) &&
  !/\b(debited|sent)\b|\bpaid to\b/i.test(text) &&
  !TOTAL.test(text);

/**
 * An amount without its ₹, on a line of its own. From a thousand up it must have commas, as every UPI
 * app writes it, or it could be the end of an account or transaction number.
 */
const BARE_AMOUNT =
  /^\W*(?:[A-Z]\s?)?((?:\d{1,2}(?:,\d{2})*,\d{3}|[1-9]\d{2},\d{3}|[1-9]\d{0,2})(?:\.\d{2})?)\W*$/m;
const PAYEE = /\bto\b[\s:]*(?:vpa\s+)?(.+)|;\s*(.+?)\s+credited\b/gi;

/** Reads a screenshot from a UPI app, or a bank's message. Null when it isn't clearly one. */
const readPayment = (text: string): Reading | null => {
  if (!PAYMENT.test(text)) return null;
  const total =
    new RegExp(String.raw`(?:₹|\brs\.?|\binr)\s*(${AMOUNT})`, "i").exec(text)?.[1] ??
    new RegExp(String.raw`\bdebited (?:by|for|with)\s+(${AMOUNT})`, "i").exec(text)?.[1] ??
    // Scans can lose the ₹ or take it for a letter: "Payment of Z120".
    new RegExp(String.raw`\bpayment of\W*[a-z]?(${AMOUNT})`, "i").exec(text)?.[1] ??
    BARE_AMOUNT.exec(text)?.[1];
  const payee = [...text.matchAll(PAYEE)]
    .map(([, to, credited]) =>
      (to ?? credited ?? "")
        .replace(/(?:[@₹;(]|\brs\b|\binr\b|\bon\b|\bvia\b|\bref|\bupi\b|\.\s|\d{3}).*/i, "")
        .trim(),
    )
    .find((name) => letters(name) >= 2);
  if (!total || !payee) return null;
  return {
    currency: "INR",
    date: dateIn(text),
    items: [],
    payer: null,
    sharedBy: null,
    title: payee.charAt(0).toUpperCase() + payee.slice(1, 60),
    total,
  };
};

/** Finds the total and the lines with a price, for when there is no model to ask. */
export const readReceiptByRules = ({ text }: ReadRequest): Reading => {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  let total: string | null = null;
  let end = lines.length;
  lines.forEach((line, at) => {
    if (!TOTAL.test(line) || NOT_TOTAL.test(line)) return;
    const next = lines[at + 1] ?? "";
    const amount = PRICED.exec(line)?.[4] ?? (/[a-z]/i.test(next) ? null : PRICED.exec(next)?.[4]);
    if (!amount) return;
    if (!total || /grand|due|payable/i.test(line)) total = amount;
    end = Math.min(end, at);
  });
  const payment = total ? null : readPayment(text);
  if (payment) return payment;
  const subtotal = lines.findIndex((line) => /sub\s*-?\s*total/i.test(line));
  if (subtotal >= 0) end = Math.min(end, subtotal);

  const limit = total ? size(total) * 2 : Infinity;
  const items: Reading["items"] = [];
  for (const line of lines.slice(0, end)) {
    const [, before = "", minus, minusToo, price = ""] = PRICED.exec(line) ?? [];
    if (!price || minus || minusToo || NOT_ITEM.test(line) || dateIn(line)) continue;
    const name = before
      .replace(/^\s*\d+\s*[x*]?\s+/i, "")
      // Drops the quantity and unit price that often stand between the name and the price.
      .replace(/(\s+[@x*₹$€£]*\s*[\d.,]+\s*[x*]?)+\s*$/i, "")
      .trim();
    const value = size(price);
    if (letters(name) < 3 || value === 0 || value > limit) continue;
    items.push({ name, price });
  }
  return {
    currency: currencyIn(text),
    date: dateIn(text),
    items,
    payer: null,
    sharedBy: null,
    // The shop's name stands above the prices, if the scan caught it at all.
    title:
      lines
        .slice(0, 8)
        .find((line) => !PRICED.test(line) && !NOT_ITEM.test(line) && letters(line) >= 4)
        ?.slice(0, 60) ?? "",
    total,
  };
};

const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/** Reads short sentences such as "Dinner 2400 paid by Sara, split with me and Kabir". */
export const readSentenceByRules = ({ people, text, today }: ReadRequest): Reading => {
  const payment = readPayment(text);
  if (payment) return payment;
  // Without the date, or its year could be the biggest number.
  const amounts = [
    ...text
      .replace(NAMED_DATE, " ")
      .matchAll(new RegExp(`(?<![\\d.,:])(?:${AMOUNT})(?![\\d:])`, "g")),
  ];
  const total = amounts.toSorted((a, b) => size(b[0]) - size(a[0]))[0]?.[0] ?? null;

  const names = [
    ...people.flatMap((name) =>
      [...new Set([name, name.split(" ")[0] ?? name])].map((word) => ({ name, word })),
    ),
    { name: "me", word: "me" },
    { name: "me", word: "i" },
    { name: "me", word: "myself" },
  ];
  const mentioned = (part: string) => [
    ...new Set(
      names
        .filter(({ word }) =>
          new RegExp(`(?<![\\p{L}])${escape(word)}(?![\\p{L}])`, "iu").test(part),
        )
        .map(({ name }) => name),
    ),
  ];
  const payer =
    mentioned(/\bpaid by\s+(\S+(?:\s\S+)?)/i.exec(text)?.[1] ?? "")[0] ??
    mentioned(/(\S+)\s+(?:paid|bought|covered|got)\b/i.exec(text)?.[1] ?? "")[0] ??
    null;

  const [, how = "", group = ""] =
    /\b(with|between|among|for me and|shared by)\s+(.+?)(?:\bpaid\b|\byesterday\b|\btoday\b|$)/i.exec(
      text,
    ) ?? [];
  const others = mentioned(group);
  // "Paid by Sara, split with me" is about the two of them.
  const sharedBy =
    others.length === 0
      ? null
      : [...new Set(/with|me and/i.test(how) ? [payer ?? "me", ...others] : others)];

  const title = (/\bfor\s+(?!me\b)(?=.*\p{L})(.+)/iu.exec(text)?.[1] ?? text)
    .replace(
      new RegExp(
        `(?:₹|€|£|\\$|\\brs\\.?)?\\s*(?:${AMOUNT})\\s*(?:rs|rupees?|inr|eur(?:os?)?|usd|dollars?|pounds?|gbp)?`,
        "gi",
      ),
      " | ",
    )
    .replace(/\b(paid by|split|with|between|among|shared|yesterday|today|last night|on)\b.*/i, "")
    .split("|")
    .map((part) => part.replace(/^[\s,.-]*(?:\S+\s+paid\b|spent|for\b)?\s*|[\s,.-]+$/gi, ""))
    .find((part) => /\p{L}{2}/u.test(part));

  return {
    currency: currencyIn(text),
    date: /\byesterday\b|\blast night\b/i.test(text) ? addDays(today, -1) : dateIn(text),
    items: [],
    payer,
    sharedBy,
    title: title ? title.charAt(0).toUpperCase() + title.slice(1) : "",
    total,
  };
};
