import { expect, test } from "bun:test";

import type { ExpenseRow } from "@/db/schema";

import { noticesOf, type News } from "@/api/notices";

const group = { currency: "INR", direct: false, id: "g", name: "Goa" };
const members = [
  { id: "a", leftAt: null, muted: false, userId: "ali" },
  { id: "s", leftAt: null, muted: false, userId: "sara" },
  { id: "o", leftAt: null, muted: false, userId: null },
  { id: "z", leftAt: 1, muted: false, userId: "zoe" },
  { id: "n", leftAt: null, muted: false, userId: "nour" },
];
const actor = { id: "ali", name: "Ali" };
const row = (extra: Partial<ExpenseRow> = {}) =>
  ({
    amount: 90_000,
    comments: [],
    currency: "INR",
    groupAmount: 90_000,
    id: "e",
    kind: "expense",
    owed: { a: 30_000, o: 30_000, s: 30_000 },
    paid: { a: 90_000 },
    title: "Dinner",
    ...extra,
  }) as ExpenseRow;
const bodies = (news: News[], by: typeof actor | null = actor) =>
  Object.fromEntries(
    [...noticesOf({ actor: by, group, members, news })].map(([id, { body }]) => [id, body]),
  );

test("tells only the others who are part of it, and what it means for them", () => {
  expect(bodies([{ row: row(), what: "added" }])).toEqual({
    sara: "Ali added “Dinner”. You owe ₹300.",
  });
  expect(bodies([{ row: row({ paid: { s: 90_000 } }), what: "changed" }])).toEqual({
    sara: "Ali changed “Dinner”. You lent ₹600.",
  });
  expect(bodies([{ row: row({ owed: { a: 45_000, z: 45_000 } }), what: "added" }])).toEqual({});
});

test("a payment says who got the money", () => {
  const paid = row({ kind: "payment", owed: { s: 90_000 }, paid: { a: 90_000 } });
  expect(bodies([{ row: paid, what: "added" }])).toEqual({
    sara: "Ali recorded that you got ₹900.",
  });
});

test("a refund says who gets something back", () => {
  const refund = { kind: "refund", title: "Hotel" } as const;
  const got = row({ ...refund, owed: { a: 90_000 }, paid: { a: 45_000, s: 45_000 } });
  expect(bodies([{ row: got, what: "added" }])).toEqual({
    sara: "Ali added the refund “Hotel”. You get ₹450 back.",
  });
  const owes = row({ ...refund, owed: { s: 90_000 }, paid: { a: 45_000, s: 45_000 } });
  expect(bodies([{ row: owes, what: "added" }])).toEqual({
    sara: "Ali added the refund “Hotel”. You owe ₹450.",
  });
});

test("many changes make one notification, and a repeating one has no author", () => {
  const news: News[] = [
    { row: row(), what: "added" },
    { row: row(), what: "deleted" },
  ];
  expect(bodies(news)).toEqual({ sara: "Ali made 2 changes you’re part of." });
  expect(bodies([{ row: row(), what: "added" }], null)).toEqual({
    ali: "“Dinner” was added. You lent ₹600.",
    sara: "“Dinner” was added. You owe ₹300.",
  });
});

test("a comment reaches whoever has a share, added it or commented before", () => {
  const talked = row({
    comments: [{ at: 1, id: "c", text: "Hi", userId: "nour" }],
    createdBy: "zoe",
  });
  expect(bodies([{ row: talked, text: "Was this lunch?", what: "commented" }])).toEqual({
    nour: "Ali on “Dinner”: Was this lunch?",
    sara: "Ali on “Dinner”: Was this lunch?",
  });
});

test("a muted group stays quiet, and a budget concerns everyone else", () => {
  const news: News[] = [{ row: row(), what: "added" }];
  const quiet = members.map((person) => ({ ...person, muted: person.id === "s" }));
  expect(noticesOf({ actor, group, members: quiet, news }).size).toBe(0);
  const told = noticesOf({ actor, budget: "Used up.", group, members, news });
  expect([...told].map(([id, { body, url }]) => [id, body, url])).toEqual([
    ["sara", "Ali added “Dinner”. You owe ₹300. Used up.", "/groups/g/expenses/e"],
    ["nour", "Used up.", "/groups/g/stats"],
  ]);
});

test("an invite reaches someone who is not in the group", () => {
  expect(bodies([{ userId: "maya", what: "invited" }])).toEqual({
    maya: "Open Billicious to answer.",
  });
});
