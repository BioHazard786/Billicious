import { CATEGORIES, type Category } from "@/lib/categories";
import { currencyDigits } from "@/lib/money/format";
import { parseUnits, unitsToText } from "@/lib/money/parse";
import { netOf, splitEqually, swapRefund, type Amounts } from "@/lib/money/split";
import type { ExpenseData } from "@/lib/ops";
import type { ExpenseRow } from "@/db/schema";

/** Reads comma-separated text, with quotes, doubled quotes and line breaks inside cells. */
export const parseCsv = (text: string) => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let at = 0; at < source.length; at += 1) {
    const char = source.charAt(at);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source.charAt(at + 1) === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      rows.push([...row, cell.replace(/\r$/, "")]);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
};

const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

/** Spreadsheets run a cell that starts like a formula, so text that does gets a quote mark first. */
const safeText = (text: string) => quote(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);

const signedText = (units: number, digits: number) =>
  (units < 0 ? "-" : "") + unitsToText(Math.abs(units), digits);

/** They stand in the category column, which is how Splitwise marks a payment. */
const KIND_LABELS = { payment: "Payment", refund: "Refund" };

const FIXED = ["Date", "Description", "Category", "Cost", "Currency"];

/** The layout Splitwise uses: one column per person, holding what they paid minus what they owe. */
export const exportCsv = (expenses: ExpenseRow[], members: { id: string; name: string }[]) => {
  const lines = expenses
    .toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt))
    .map((expense) => {
      const digits = currencyDigits(expense.currency);
      const net = netOf({ ...expense, groupAmount: expense.amount });
      const category =
        expense.kind !== "expense"
          ? KIND_LABELS[expense.kind]
          : (CATEGORIES[expense.category as Category]?.label ?? "General");
      return [
        expense.date,
        safeText(expense.title),
        category,
        unitsToText(expense.amount, digits),
        expense.currency,
        ...members.map(({ id }) => signedText(net[id] ?? 0, digits)),
      ].join(",");
    });
  return [[...FIXED, ...members.map(({ name }) => safeText(name))].join(","), ...lines].join(
    "\r\n",
  );
};

export interface ImportedRow {
  amount: number;
  category: Category;
  currency: string;
  date: string;
  kind: ExpenseData["kind"];
  /** Column number of each person to what they are up or down. */
  net: Record<number, number>;
  title: string;
}

const KEYWORDS: [RegExp, Category][] = [
  [/\b(grocer|supermarket|vegetable|milk)/i, "groceries"],
  [
    /\b(food|dining|restaurant|liquor|eating|breakfast|lunch|dinner|coffee|cafe|pizza|snack|drinks)/i,
    "food",
  ],
  [
    /\b(taxi|cab|car|fuel|gas|petrol|diesel|parking|toll|bus|train|bicycle|transport|uber)\b/i,
    "transport",
  ],
  [/\b(hotel|hostel|plane|flight|travel)/i, "travel"],
  [/\b(rent|mortgage|household|furniture|maintenance|home|pets)\b/i, "home"],
  [/\b(electric|heat|water|internet|wifi|phone|trash|utilit|bill|insurance|tax)/i, "bills"],
  [/\b(movie|music|game|sport|entertainment|fun\b|concert)/i, "fun"],
  [/\b(cloth|gift|electronics|shopping)/i, "shopping"],
];

export const guessCategory = (text: string): Category =>
  KEYWORDS.find(([pattern]) => pattern.test(text))?.[1] ?? "general";

/** Reads a Splitwise group export, or one of our own. `skipped` counts rows that made no sense. */
export const readSplitwise = (text: string) => {
  const [header = [], ...lines] = parseCsv(text);
  const names = header.slice(FIXED.length).map((name) => name.trim());
  if (FIXED.some((title, at) => header[at]?.trim() !== title) || names.length === 0) return null;

  const known = new Set(Intl.supportedValuesOf("currency"));
  const rows: ImportedRow[] = [];
  let skipped = 0;
  for (const cells of lines) {
    const [date = "", title = "", category = "", cost = "", currency = ""] = cells.map((cell) =>
      cell.trim(),
    );
    // The export ends with a row of balances, which has no cost.
    if (cost === "") continue;
    const digits = known.has(currency) ? currencyDigits(currency) : 0;
    const amount = parseUnits(cost, digits);
    const net: Record<number, number> = {};
    let isReadable =
      known.has(currency) &&
      Boolean(amount) &&
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      !Number.isNaN(Date.parse(date));
    names.forEach((_, at) => {
      const value = cells[FIXED.length + at]?.trim() ?? "";
      const part = value === "" ? 0 : parseUnits(value.replace(/^-/, ""), digits);
      if (part === null) isReadable = false;
      else if (part > 0) net[at] = value.startsWith("-") ? -part : part;
    });
    const drift = Object.values(net).reduce((all, part) => all + part, 0);
    const largest = Object.entries(net).toSorted(([, a], [, b]) => Math.abs(b) - Math.abs(a))[0];
    // Splitwise rounds each column by itself, so allow for a unit per person.
    if (Math.abs(drift) > names.length) isReadable = false;
    else if (largest) net[Number(largest[0])] = largest[1] - drift;
    const lent = Object.values(net).reduce((all, part) => all + Math.max(0, part), 0);
    if (!isReadable || !amount || lent > amount) {
      skipped += 1;
      continue;
    }
    rows.push({
      amount,
      category: guessCategory(`${category} ${title}`),
      currency,
      date,
      kind:
        category === KIND_LABELS.payment
          ? "payment"
          : category === KIND_LABELS.refund
            ? "refund"
            : "expense",
      net,
      title: title.slice(0, 120) || "Expense",
    });
  }
  return { names, rows, skipped };
};

/**
 * Turns nets back into who paid and who owed. The file only has the difference, so whoever is up is
 * taken as having paid, and what they paid for themselves is shared equally among them.
 */
export const paidAndOwed = (
  { amount, net }: Pick<ImportedRow, "amount" | "net">,
  ids: string[],
) => {
  const paid: Amounts = {};
  const owed: Amounts = {};
  for (const [column, part] of Object.entries(net)) {
    const id = ids[Number(column)];
    if (!id) continue;
    if (part > 0) paid[id] = (paid[id] ?? 0) + part;
    if (part < 0) owed[id] = (owed[id] ?? 0) - part;
  }
  const lent = Object.values(paid).reduce((all, part) => all + part, 0);
  const payers = Object.keys(paid);
  if (amount > lent) {
    const own = splitEqually(amount - lent, payers.length > 0 ? payers : ids.slice(0, 1));
    for (const [id, part] of Object.entries(own)) {
      if (part === 0) continue;
      paid[id] = (paid[id] ?? 0) + part;
      owed[id] = (owed[id] ?? 0) + part;
    }
  }
  return { owed, paid };
};

/** For a refund, whoever is down got the money, so it is read as an expense and swapped back. */
const sidesOf = ({ amount, kind, net }: ImportedRow, ids: string[]) => {
  const asExpense =
    kind === "refund"
      ? Object.fromEntries(Object.entries(net).map(([column, part]) => [column, -part]))
      : net;
  return swapRefund({ kind, ...paidAndOwed({ amount, net: asExpense }, ids) });
};

/** The same file gives the same ids, so importing it again adds nothing twice. */
export const importId = async (groupId: string, row: ImportedRow, occurrence: number) => {
  const text = JSON.stringify([
    groupId,
    row.date,
    row.title,
    row.amount,
    row.currency,
    row.net,
    occurrence,
  ]);
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  ).slice(0, 16);
  // Marks it as a valid UUID, version 8: "made in a way of our own".
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x80;
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80;
  return hash.toHex().replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
};

export const importedExpense = (
  row: ImportedRow,
  ids: string[],
  groupAmount: number,
): ExpenseData => ({
  amount: row.amount,
  category: row.category,
  currency: row.currency,
  date: row.date,
  groupAmount,
  items: null,
  notes: "",
  splitMode: "exact",
  title: row.title,
  weights: null,
  ...sidesOf(row, ids),
});
