import { expect, test } from "bun:test";

import {
  OTHER,
  byPerson,
  calendarMonth,
  calendarOf,
  comparison,
  costsOf,
  daysIn,
  flowsOf,
  lastMonths,
  layoutFlows,
  monthParts,
  paceOf,
  regularsOf,
  sum,
  totalsBy,
  usualMonth,
} from "@/lib/spending";

type Row = Parameters<typeof costsOf>[0][number];
const now = "2026-12-31";

let count = 0;
const row = (date: string, groupAmount: number, change: Partial<Row> = {}): Row => {
  count += 1;
  const all = {
    amount: groupAmount,
    category: "food",
    date,
    groupAmount,
    groupId: "g",
    id: String(count),
    kind: "expense" as const,
    owed: { a: groupAmount / 2, b: groupAmount / 2 },
    paid: { a: groupAmount },
    sub: "",
    title: "Something",
    ...change,
  };
  // A refund is saved with its sides swapped.
  return all.kind === "refund" ? { ...all, owed: all.paid, paid: all.owed } : all;
};
const costs = (...rows: Row[]) => costsOf(rows, null);

test("payments don't count, refunds come off, and a share is only yours", () => {
  const rows = [
    row("2026-12-01", 1000),
    row("2026-12-02", 400, { kind: "refund" }),
    row("2026-12-03", 9000, { kind: "payment" }),
    row("2026-12-04", 600, { owed: { b: 600 } }),
  ];
  expect(sum(costsOf(rows, null))).toBe(1200);
  expect(costsOf(rows, "a").map(({ amount }) => amount)).toEqual([500, -200]);
  expect(sum(costsOf(rows, "b"))).toBe(900);
});

test("months go back a half year at least and a year at most, gaps included", () => {
  expect(lastMonths("2026-12", "2027-02-10")).toEqual([
    "2026-09",
    "2026-10",
    "2026-11",
    "2026-12",
    "2027-01",
    "2027-02",
  ]);
  expect(lastMonths("2020-01", now)).toHaveLength(12);
  expect([daysIn("2027-02"), daysIn("2028-02"), daysIn("2026-12")]).toEqual([28, 29, 31]);
});

test("five categories keep their color, the rest and Misc are Other", () => {
  const keys = ["food", "bills", "travel", "home", "medical", "pets"];
  const all = costs(
    ...keys.map((category, at) => row("2026-12-01", 1000 - at, { category })),
    row("2026-11-01", 5000, { category: "general" }),
  );
  const { parts, series } = monthParts(all, ["2026-11", "2026-12"]);
  expect(series.map(({ key }) => key)).toEqual([...keys.slice(0, 5), OTHER]);
  expect(parts.find(({ month }) => month === "2026-11")).toEqual({
    amount: 5000,
    key: OTHER,
    month: "2026-11",
  });
  expect(sum(parts)).toBe(sum(all));
});

test("usual is the median of earlier months, and by now means by this day", () => {
  const all = costs(
    row("2026-09-30", 1000),
    row("2026-10-05", 3000),
    row("2026-11-20", 9000),
    row("2026-12-10", 2000),
  );
  expect(usualMonth(all, now)).toBe(3000);
  expect(comparison(all, "2026-12", now)).toEqual({ difference: -1000, isNow: true, only: null });
  // On the 10th, September and November had nothing yet.
  expect(comparison(all, "2026-12", "2026-12-10")?.difference).toBe(2000);
  // The 31st takes in the 30th of a shorter month.
  expect(comparison(all, "2026-10", now)).toEqual({
    difference: 2000,
    isNow: false,
    only: "2026-09",
  });
  expect(comparison(all, "2026-09", now)).toBeNull();
  expect([usualMonth([], now), comparison([], "2026-12", now)]).toEqual([null, null]);
  expect(usualMonth(costs(row("2026-11-01", 500)), now)).toBeNull();
  // Most months had nothing, so nothing is usual.
  expect(usualMonth(costs(row("2026-06-01", 500)), now)).toBeNull();
});

test("the pace needs last month, and stops today", () => {
  expect(paceOf(costs(row("2026-12-01", 100)), now)).toBeNull();
  const pace = paceOf(
    costs(row("2026-11-30", 900), row("2026-12-01", 100), row("2026-12-03", 50)),
    "2026-12-03",
  );
  expect(pace?.now.map(({ amount }) => amount)).toEqual([100, 100, 150]);
  expect(pace?.before).toHaveLength(30);
  expect(pace?.before.at(-1)).toEqual({ amount: 900, day: 30 });
});

test("a calendar has every day, and a cheap one is still seen next to rent", () => {
  const days = calendarOf(
    costs(
      row("2026-12-01", 90_000),
      row("2026-12-02", 100),
      row("2026-12-03", 50, { kind: "refund" }),
    ),
    "2026-12",
  );
  expect(days).toHaveLength(31);
  expect(days.slice(0, 4).map(({ size }) => Math.round(size * 100))).toEqual([100, 71, 0, 0]);
});

test("the calendar takes the picked month, the only one, or this one", () => {
  const trip = costs(...[1, 2, 3, 4, 5].map((day) => row(`2026-08-0${day}`, 100)));
  expect(calendarMonth(trip, null, now)).toBe("2026-08");
  expect(calendarMonth(trip.slice(1), null, now)).toBeNull();
  const both = [...trip, ...costs(row("2026-12-01", 100))];
  expect(calendarMonth(both, null, now)).toBeNull();
  expect(calendarMonth(both, "2026-08", now)).toBe("2026-08");
});

test("regulars are brands used three times, with a bar for each of six months", () => {
  const swiggy = { sub: "swiggy" };
  const regulars = regularsOf(
    costs(
      row("2026-12-05", 400, swiggy),
      row("2026-12-04", 100, { ...swiggy, kind: "refund" }),
      row("2026-11-05", 200, swiggy),
      row("2026-07-05", 200, swiggy),
      row("2026-06-30", 999, swiggy),
      ...["01", "02", "03"].map((day) => row(`2026-12-${day}`, 100, { sub: "lunch" })),
      ...["01", "02"].map((day) => row(`2026-12-${day}`, 100, { sub: "zomato" })),
    ),
    now,
  );
  expect(regulars).toHaveLength(1);
  expect(regulars[0]).toMatchObject({ amount: 700, count: 3, look: { label: "Swiggy" } });
  expect(regulars[0]?.months).toEqual([200, 0, 0, 0, 200, 300]);
});

test("paid and share add up to the same, also with a refund", () => {
  const rows = [
    row("2026-12-01", 1000),
    row("2026-12-02", 200, { kind: "refund" }),
    row("2026-12-03", 600, { category: "travel", paid: { b: 600 } }),
  ];
  const people = byPerson(rows);
  expect(people).toEqual([
    { id: "a", paid: 800, share: 700 },
    { id: "b", paid: 600, share: 700 },
  ]);
  const { flows, series } = flowsOf(rows);
  expect(flows.toSorted((x, y) => (x.from < y.from ? -1 : 1))).toEqual([
    { amount: 800, from: "a", to: "food" },
    { amount: 600, from: "b", to: "travel" },
  ]);
  expect(series.map(({ key }) => key)).toEqual(["food", "travel"]);
  expect(totalsBy(costsOf(rows, null), ({ category }) => category)[0]?.key).toBe("food");
});

test("ribbons fill their blocks without overlapping, and small blocks keep room for text", () => {
  const flows = [
    { amount: 900, from: "a", to: "food" },
    { amount: 10, from: "b", to: "food" },
    { amount: 90, from: "b", to: "travel" },
  ];
  const { height, payers, ribbons, things } = layoutFlows(flows, ["food", "travel"], {
    from: 60,
    to: 44,
  });
  expect(payers.map(({ key }) => key)).toEqual(["a", "b"]);
  for (const blocks of [payers, things]) {
    expect(Math.min(...blocks.map((block) => block.height))).toBeGreaterThanOrEqual(44);
    expect(blocks.at(-1)!.top + blocks.at(-1)!.height).toBeCloseTo(height);
    expect(blocks[1]!.top).toBeGreaterThan(blocks[0]!.top + blocks[0]!.height);
  }
  const toFood = ribbons.filter(({ to }) => to === "food");
  expect(toFood[1]!.y2).toBeCloseTo(toFood[0]!.y2 + toFood[0]!.width);
  expect(ribbons.reduce((all, { width }) => all + width, 0)).toBeCloseTo(260);
});
