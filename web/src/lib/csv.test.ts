import { expect, test } from "bun:test";

import type { ExpenseRow } from "@/db/schema";

import { exportCsv, importId, importedExpense, parseCsv, readSplitwise } from "@/lib/csv";
import { costOf, netOf } from "@/lib/money/split";

const FILE = `Date,Description,Category,Cost,Currency,Ali,"Khan, Sara",Kabir

2026-12-01,"Dinner, ""big"" one",Dining out,100.00,INR,66.67,-33.33,-33.34
2026-12-02,Taxi,Taxi,90.00,INR,20.00,10.00,-30.00
2026-12-03,Sara K. paid Ali S.,Payment,33.33,INR,-33.33,33.33,0.00
2026-12-04,Only mine,General,50.00,INR,0.00,0.00,0.00
2026-12-05,Broken,General,abc,INR,1.00,-1.00,0.00
2026-12-06,Off,General,50.00,INR,40.00,-10.00,0.00
2026-12-07,Ramen,Dining out,1001,JPY,667,-334,-334

2026-12-29,Total balance, , ,INR,53.34,10.00,-63.34
`;

test("reads quotes, line breaks and Windows endings", () => {
  expect(parseCsv('a,"b ""c"", d"\r\n"two\nlines",\r\n\r\nlast,1')).toEqual([
    ["a", 'b "c", d'],
    ["two\nlines", ""],
    ["last", "1"],
  ]);
});

test("a Splitwise export keeps everyone's balance", () => {
  const file = readSplitwise(FILE);
  expect(file?.names).toEqual(["Ali", "Khan, Sara", "Kabir"]);
  expect(file?.skipped).toBe(2);
  expect(file?.rows.map((row) => [row.title, row.category, row.kind])).toEqual([
    ['Dinner, "big" one', "food", "expense"],
    ["Taxi", "transport", "expense"],
    ["Sara K. paid Ali S.", "general", "payment"],
    ["Only mine", "general", "expense"],
    ["Ramen", "food", "expense"],
  ]);
  for (const row of file?.rows ?? []) {
    const data = importedExpense(row, ["a", "b", "c"], row.amount);
    const total = (parts: Record<string, number>) =>
      Object.values(parts).reduce((all, part) => all + part, 0);
    expect([total(data.paid), total(data.owed)]).toEqual([row.amount, row.amount]);
    const net = netOf(data);
    ["a", "b", "c"].forEach((id, at) => expect(net[id] ?? 0).toBe(row.net[at] ?? 0));
  }
  expect(readSplitwise("Name,Age\nAli,3")).toBeNull();
});

test("our own export can be imported again", () => {
  const rows = readSplitwise(FILE)?.rows ?? [];
  const saved = rows.map(
    (row, createdAt) =>
      ({ ...importedExpense(row, ["a", "b", "c"], row.amount), createdAt }) as ExpenseRow,
  );
  const members = ["a", "b", "c"].map((id) => ({ id, name: id }));
  const again = readSplitwise(exportCsv(saved, members));
  expect(again?.rows.map((row) => row.net)).toEqual(rows.map((row) => row.net));
  expect(again?.rows.map(({ category, sub }) => [category, sub])).toEqual(
    rows.map(({ category, sub }) => [category, sub]),
  );
  // From before there were subcategories.
  const older = readSplitwise(
    exportCsv(saved, members).replace("Food & Drinks › Dinner", "Eating out"),
  );
  expect(older?.rows[0]).toMatchObject({ category: "food", sub: "eating-out" });
  const [first] = saved;
  expect(exportCsv([{ ...first, title: "=1+1" } as ExpenseRow], members)).toContain("'=1+1");
});

test("a refund comes back from our own export as a refund", () => {
  const [some] = readSplitwise(FILE)!.rows;
  const refund: ExpenseRow = {
    ...(importedExpense(some!, ["a", "b", "c"], 9000) as ExpenseRow),
    amount: 9000,
    createdAt: 0,
    kind: "refund",
    owed: { a: 9000 },
    paid: { a: 3000, b: 3000, c: 3000 },
    title: "Hotel",
  };
  const members = ["a", "b", "c"].map((id) => ({ id, name: id }));
  const [row] = readSplitwise(exportCsv([refund], members))!.rows;
  const back = importedExpense(row!, ["a", "b", "c"], 9000);
  expect(back).toMatchObject({ category: "travel", kind: "refund" });
  expect(netOf(back)).toEqual(netOf(refund));
  expect(["a", "b", "c", null].map((id) => costOf(back, id))).toEqual([-3000, -3000, -3000, -9000]);
});

test("import ids are stable, distinct and accepted by the server", async () => {
  const [row] = readSplitwise(FILE)?.rows ?? [];
  if (!row) throw new Error("no row");
  const id = await importId("g", row, 0);
  expect(await importId("g", row, 0)).toBe(id);
  expect(await importId("g", row, 1)).not.toBe(id);
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
