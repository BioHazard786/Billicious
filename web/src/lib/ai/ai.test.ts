import { expect, test } from "bun:test";

import { fillFrom, parseReading, type ReadRequest } from "./reading";
import { readReceiptByRules, readSentenceByRules } from "./rules";

const people = [
  { id: "z", name: "Zoya" },
  { id: "s", name: "Sara Khan" },
  { id: "k", name: "Kabir" },
];
const today = "2026-12-29";
const context = { currency: "INR", meId: "z", people, today };
const ask = (kind: ReadRequest["kind"], text: string): ReadRequest => ({
  currency: "INR",
  kind,
  people: people.map(({ name }) => name),
  text,
  today,
});
const sentence = (text: string) => fillFrom(readSentenceByRules(ask("sentence", text)), context);

test("a sentence without a model", () => {
  expect(sentence("Dinner 2400 paid by Sara, split with me and Kabir")).toMatchObject({
    amount: "2400",
    category: "food",
    payer: "s",
    title: "Dinner",
  });
  expect(
    sentence("Dinner 2400 paid by Sara, split with me and Kabir").included?.toSorted(),
  ).toEqual(["k", "s", "z"]);
  expect(sentence("I paid ₹1,250.50 for taxi to the airport yesterday")).toMatchObject({
    amount: "1250.50",
    category: "transport",
    currency: "INR",
    date: "2026-12-28",
    payer: "z",
    title: "Taxi to the airport",
  });
  expect(sentence("Kabir paid 90 euros for museum tickets with Sara")).toMatchObject({
    amount: "90",
    currency: "EUR",
    payer: "k",
    title: "Museum tickets",
  });
  expect(sentence("Lunch 300 paid by Kabir, split with me").included).toEqual(["k", "z"]);
  expect(sentence("Lunch 300 with Kabir").included).toEqual(["z", "k"]);
  // Naming people beats a usual split, such as 60/40.
  expect(sentence("Lunch 300 with Kabir").splitMode).toBe("equal");
  const plain = sentence("groceries 560");
  expect(plain.splitMode).toBeUndefined();
  expect(plain).toMatchObject({ amount: "560", title: "Groceries" });
  expect(plain.included).toBeUndefined();
  expect(plain.payer).toBeUndefined();
});

test("a receipt without a model", () => {
  const text = `CAFE LEELA
GSTIN 29ABCDE1234F1Z5
Date: 24/12/2026 19:45
2 x Masala Dosa 120.00 240.00
Filter Coffee 60.00
Sub Total 300.00
CGST 2.5% 7.50
SGST 2.5% 7.50
Grand Total Rs. 315.00
Cash 500.00
Change 185.00`;
  const draft = fillFrom(readReceiptByRules(ask("receipt", text)), context);
  expect(draft).toMatchObject({
    amount: "315",
    category: "food",
    currency: "INR",
    date: "2026-12-24",
    splitMode: "items",
    title: "CAFE LEELA",
  });
  expect(draft.items?.map(({ amount, name }) => [name, amount])).toEqual([
    ["Masala Dosa", "240"],
    ["Filter Coffee", "60"],
  ]);
});

test("a model's answer is checked before it reaches the form", () => {
  const reading = parseReading(`\`\`\`json
{"title":"Shop","total":null,"currency":"rupees","date":"2031-01-01","items":[{"name":"Tea","price":"₹ 1,020.50"},{"name":"Offer","price":"-20"},{"name":"Bag","price":"n/a"}],"payer":"Nobody","sharedBy":["me","Stranger"]}
\`\`\``);
  const draft = fillFrom(reading, context);
  expect(draft).toMatchObject({
    amount: "1020.50",
    currency: "INR",
    included: ["z"],
    title: "Shop",
  });
  expect(draft.items).toHaveLength(1);
  expect(draft.date).toBeUndefined();
  expect(draft.payer).toBeUndefined();
  expect(() => parseReading("Sorry, I can’t help")).toThrow();
  expect(() =>
    parseReading(
      '{"title":"","total":null,"currency":null,"date":null,"items":[],"payer":null,"sharedBy":null}',
    ),
  ).toThrow();
});
