import { lookOf, placeOf, type Look, type OwnCategory } from "@/lib/categories";
import { addDays, today } from "@/lib/dates";
import { costOf } from "@/lib/money/split";
import type { Expense } from "@/lib/store/store";

/** The numbers behind every chart, in one currency. Refunds are below zero, payments left out. */

type Row = Pick<
  Expense,
  | "amount"
  | "category"
  | "date"
  | "groupAmount"
  | "groupId"
  | "id"
  | "kind"
  | "owed"
  | "paid"
  | "title"
> & { sub?: string | null };

export interface Cost {
  amount: number;
  /** The key of its main category. */
  category: string;
  date: string;
  groupId: string;
  id: string;
  look: Look;
  main: Look;
  /** `yyyy-mm`. */
  month: string;
  sub: string;
  title: string;
}

/** What each expense cost everyone, or one member. Those that cost them nothing are left out. */
export const costsOf = (rows: Row[], who: string | null, own?: OwnCategory[]): Cost[] =>
  rows.flatMap((row) => {
    if (row.kind === "payment") return [];
    const amount = costOf(row, who);
    if (amount === 0) return [];
    const { main, ...look } = lookOf(row, own);
    const { date, groupId, id, title } = row;
    return {
      ...placeOf(row, own),
      amount,
      date,
      groupId,
      id,
      look,
      main,
      month: date.slice(0, 7),
      title,
    };
  });

export const sum = (costs: { amount: number }[]) =>
  costs.reduce((all, { amount }) => all + amount, 0);

/** Groups costs and adds each group up, the most expensive first. */
export const totalsBy = (costs: Cost[], keyOf: (cost: Cost) => string) =>
  [...Map.groupBy(costs, keyOf)]
    .map(([key, own]) => ({ amount: sum(own), costs: own, key }))
    .toSorted((a, b) => b.amount - a.amount);

const FEWEST_MONTHS = 6;
const MOST_MONTHS = 12;

const monthBefore = (month: string) => addDays(`${month}-01`, -1).slice(0, 7);

export const daysIn = (month: string) => {
  const [year = 0, number = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};

/** The latest months up to now, empty ones included, so gaps in spending show as gaps. */
export const lastMonths = (first: string, now = today()) => {
  const months = [now.slice(0, 7)];
  while (
    months.length < FEWEST_MONTHS ||
    (months.length < MOST_MONTHS && (months[0] ?? "") > first)
  ) {
    months.unshift(monthBefore(months[0]!));
  }
  return months;
};

const MOST_COLORS = 5;
export const OTHER = "other";

/**
 * Each month cut into categories. The five biggest of all months keep their color, and the rest is
 * Other, because more colors can't be told apart. Misc is always in Other: both say the same.
 */
export const monthParts = (costs: Cost[], months: string[]) => {
  const shown = new Set(months);
  const inside = costs.filter(({ month }) => shown.has(month));
  const top = totalsBy(
    inside.filter(({ category }) => category !== "general"),
    ({ category }) => category,
  )
    .filter(({ amount }) => amount > 0)
    .slice(0, MOST_COLORS);
  const keys = new Set(top.map(({ key }) => key));
  const series = top.map(({ costs: own, key }) => ({
    color: own[0]!.main.color,
    icon: own[0]!.main.icon,
    key,
    label: own[0]!.main.label,
  }));
  const hasOther = inside.some(({ category }) => !keys.has(category));
  if (hasOther) {
    series.push({ color: "var(--chart-other)", icon: undefined, key: OTHER, label: "Other" });
  }
  const parts = [...Map.groupBy(inside, ({ month }) => month)].flatMap(([month, own]) =>
    totalsBy(own, ({ category }) => (keys.has(category) ? category : OTHER)).map(
      ({ amount, key }) => ({ amount, key, month }),
    ),
  );
  return { parts, series };
};

const median = (values: number[]) => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2
    ? (sorted[middle] ?? 0)
    : Math.round(((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2);
};

const USUAL_MONTHS = 6;

/** The months with any history before this one, the latest six at most. */
const earlierMonths = (costs: Cost[], month: string) => {
  const first = costs.reduce((least, cost) => (cost.month < least ? cost.month : least), month);
  const months: string[] = [];
  for (let one = monthBefore(month); one >= first && months.length < USUAL_MONTHS;) {
    months.push(one);
    one = monthBefore(one);
  }
  return months;
};

/** What was spent in a month up to a day of it. The 31st counts all of a shorter month. */
const spentBy = (costs: Cost[], month: string, day: number) =>
  sum(costs.filter(({ date, month: its }) => its === month && Number(date.slice(8)) <= day));

/**
 * How a month compares with what is usual: the median of the months before it, or with only one, that
 * one. This month is compared up to today. Null when there is nothing to compare with.
 */
export const comparison = (costs: Cost[], month: string, now = today()) => {
  const earlier = earlierMonths(costs, month);
  const isNow = month === now.slice(0, 7);
  const day = isNow ? Number(now.slice(8)) : 31;
  if (earlier.length === 0) return null;
  const before = median(earlier.map((one) => spentBy(costs, one, day)));
  return {
    /** Below zero when it is less than usual. */
    difference: spentBy(costs, month, day) - before,
    isNow,
    /** The one month it is compared with, or null for the usual. */
    only: earlier.length === 1 ? earlier[0]! : null,
  };
};

/** What a whole month usually costs. Null before there are two to go by, or when it is nothing. */
export const usualMonth = (costs: Cost[], now = today()) => {
  const earlier = earlierMonths(costs, now.slice(0, 7));
  const usual = median(earlier.map((month) => spentBy(costs, month, 31)));
  return earlier.length < 2 || usual <= 0 ? null : usual;
};

const runningTotal = (costs: Cost[], month: string, days: number) => {
  const byDay = new Map<number, number>();
  for (const { amount, date, month: its } of costs) {
    if (its !== month) continue;
    const day = Number(date.slice(8));
    byDay.set(day, (byDay.get(day) ?? 0) + amount);
  }
  let total = 0;
  return Array.from({ length: days }, (_, at) => {
    total += byDay.get(at + 1) ?? 0;
    return { amount: total, day: at + 1 };
  });
};

/** This month and the last as running totals, a point a day. Null unless both have something. */
export const paceOf = (costs: Cost[], now = today()) => {
  const month = now.slice(0, 7);
  const last = monthBefore(month);
  const has = (one: string) => costs.some((cost) => cost.month === one);
  if (!has(month) || !has(last)) return null;
  // Something dated ahead belongs to a later day.
  return {
    before: runningTotal(costs, last, daysIn(last)),
    last,
    month,
    now: runningTotal(costs, month, Number(now.slice(8))),
  };
};

/** Each day of a month with what it cost, and how wide its bubble is, from 0 to 1. */
export const calendarOf = (costs: Cost[], month: string) => {
  const byDay = Map.groupBy(
    costs.filter((cost) => cost.month === month),
    ({ date }) => date,
  );
  const days = Array.from({ length: daysIn(month) }, (_, at) => {
    const date = `${month}-${String(at + 1).padStart(2, "0")}`;
    const own = byDay.get(date) ?? [];
    return { amount: sum(own), costs: own, date };
  });
  // A rent day is the biggest, but not so much that all others look the same.
  const [first = 0, second = first] = days.map(({ amount }) => amount).toSorted((a, b) => b - a);
  const most = second > 0 ? Math.min(first, second * 2) : first;
  // The square root makes the area fit the amount.
  return days.map((day) => ({
    ...day,
    size: day.amount > 0 ? Math.sqrt(Math.min(1, day.amount / most)) : 0,
  }));
};

/** Fewer expenses are easier to read as a list than as a calendar. */
const FEWEST_IN_CALENDAR = 5;

/**
 * The month whose days are worth showing, or null. Without a picked one that is the only month there
 * is, or else this one.
 */
export const calendarMonth = (costs: Cost[], picked: string | null, now = today()) => {
  const months = new Set(costs.map(({ month }) => month));
  const month = picked ?? (months.size === 1 ? [...months][0]! : now.slice(0, 7));
  return costs.filter((cost) => cost.month === month).length < FEWEST_IN_CALENDAR ? null : month;
};

export const REGULAR_MONTHS = 6;
const REGULAR_TIMES = 3;
const MOST_REGULARS = 6;

/**
 * The places someone keeps going back to, by how often. Only what has a color of its own counts, so
 * brands and what a group named itself: "Lunch" isn't a place.
 */
export const regularsOf = (costs: Cost[], now = today()) => {
  const months = lastMonths(now.slice(0, 7), now).slice(-REGULAR_MONTHS);
  return totalsBy(
    costs.filter(
      ({ look, main, month, sub }) =>
        sub !== "" && look.color !== main.color && months.includes(month),
    ),
    ({ category, sub }) => `${category} ${sub}`,
  )
    .map(({ amount, costs: own, key }) => ({
      amount,
      // Getting money back isn't another visit.
      count: own.filter((cost) => cost.amount > 0).length,
      key,
      look: own[0]!.look,
      months: months.map((month) => sum(own.filter((cost) => cost.month === month))),
    }))
    .filter(({ count }) => count >= REGULAR_TIMES)
    .toSorted((a, b) => b.count - a.count)
    .slice(0, MOST_REGULARS);
};

/** With the sides swapped, someone's cost is what they paid. A refund they got comes off. */
const paidBy = (row: Row, id: string) => costOf({ ...row, owed: row.paid, paid: row.owed }, id);

/** What each member paid, and what was for them. Whoever has neither is left out. */
export const byPerson = (rows: Row[]) => {
  const people = new Map<string, { paid: number; share: number }>();
  const of = (id: string) => {
    const one = people.get(id) ?? { paid: 0, share: 0 };
    people.set(id, one);
    return one;
  };
  for (const row of rows) {
    if (row.kind === "payment") continue;
    for (const id of new Set([...Object.keys(row.paid), ...Object.keys(row.owed)])) {
      of(id).paid += paidBy(row, id);
      of(id).share += costOf(row, id);
    }
  }
  return [...people]
    .map(([id, amounts]) => ({ id, ...amounts }))
    .filter(({ paid, share }) => paid !== 0 || share !== 0)
    .toSorted((a, b) => b.paid - a.paid || b.share - a.share);
};

/** How much each member paid for each main category, for the ribbons between them. */
export const flowsOf = (rows: Row[], own?: OwnCategory[]) => {
  const { series } = monthParts(costsOf(rows, null, own), [
    ...new Set(rows.map(({ date }) => date.slice(0, 7))),
  ]);
  const keys = new Set(series.map(({ key }) => key));
  const flows = new Map<string, { amount: number; from: string; to: string }>();
  for (const row of rows) {
    if (row.kind === "payment") continue;
    const { category } = placeOf(row, own);
    const to = keys.has(category) ? category : OTHER;
    for (const from of Object.keys(row.kind === "refund" ? row.owed : row.paid)) {
      const flow = flows.get(`${from} ${to}`) ?? { amount: 0, from, to };
      flow.amount += paidBy(row, from);
      flows.set(`${from} ${to}`, flow);
    }
  }
  // A ribbon can't be thinner than nothing, for example when more came back than was spent.
  const shown = [...flows.values()].filter(({ amount }) => amount > 0);
  return { flows: shown, series: series.filter(({ key }) => shown.some(({ to }) => to === key)) };
};

const FLOW_HEIGHT = 260;
const FLOW_GAP = 6;

/** Stacks blocks as tall as their amount, but never too low for their text, over the whole height. */
const stackBlocks = (totals: [string, number][], least: number, scale: number, height: number) => {
  const tall = totals.map(([, amount]) => Math.max(least, amount * scale));
  const free = height - sum(tall.map((amount) => ({ amount })));
  const gap = totals.length > 1 ? free / (totals.length - 1) : 0;
  let top = totals.length > 1 ? 0 : free / 2;
  return totals.map(([key, amount], at) => {
    const block = { amount, height: tall[at]!, key, top };
    top += tall[at]! + gap;
    return block;
  });
};

/** Where the ribbons and the blocks at both of their ends go, in pixels from the top. */
export const layoutFlows = (
  flows: { amount: number; from: string; to: string }[],
  order: string[],
  least: { from: number; to: number },
) => {
  const totalsOf = (end: "from" | "to") =>
    [...Map.groupBy(flows, (flow) => flow[end])].map(
      ([key, own]) => [key, sum(own)] as [string, number],
    );
  const from = totalsOf("from").toSorted((a, b) => b[1] - a[1]);
  const to = totalsOf("to").toSorted((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const scale = FLOW_HEIGHT / Math.max(sum(flows), 1);
  const needs = (totals: [string, number][], one: number) =>
    totals.reduce((all, [, amount]) => all + Math.max(one, amount * scale) + FLOW_GAP, -FLOW_GAP);
  const height = Math.max(needs(from, least.from), needs(to, least.to));
  const payers = stackBlocks(from, least.from, scale, height);
  const things = stackBlocks(to, least.to, scale, height);
  // In a block taller than its amount, the ribbons stay together in the middle.
  const starts = (blocks: typeof payers) =>
    new Map(blocks.map((one) => [one.key, one.top + (one.height - one.amount * scale) / 2]));
  const [left, right] = [starts(payers), starts(things)];
  const ribbons = payers.flatMap((payer) =>
    things.flatMap((thing) => {
      const flow = flows.find((one) => one.from === payer.key && one.to === thing.key);
      if (!flow) return [];
      const width = flow.amount * scale;
      const [y1, y2] = [left.get(payer.key)!, right.get(thing.key)!];
      left.set(payer.key, y1 + width);
      right.set(thing.key, y2 + width);
      return { ...flow, width, y1, y2 };
    }),
  );
  return { height, payers, ribbons, things };
};
