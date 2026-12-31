import { expect, test } from "bun:test";

import type { Reading } from "@/lib/ai/reading";
import { describeDraft, pickGroup, quickAction, quickDraft, type QuickGroup } from "@/lib/quick";

const today = "2026-12-31";

const place = (id: string, names: string[], more: object = {}) => {
  const people = ["Mira", ...names].map((name) => ({ id: `${id}-${name}`, leftAt: null, name }));
  return {
    expenses: [],
    group: {
      categories: [],
      currency: "INR",
      defaultSplit: null,
      direct: names.length === 1,
      id,
      name: id,
      ...more,
    },
    me: people[0],
    members: new Map(people.map((person) => [person.id, person])),
  } as unknown as QuickGroup;
};

// The last used first.
const goa = place("goa", ["Sara Khan", "Kabir"]);
const flat = place("flat", ["Sara Ali", "Zoya", "Kabir"]);
const sara = place("sara", ["Sara Khan"]);
const groups = [goa, flat, sara];
const pick = (text: string, from: Parameters<typeof pickGroup>[2] = {}) =>
  pickGroup(groups, text, from)?.group.id;

test("the group comes from who is named", () => {
  expect(pick("")).toBe("goa");
  expect(pick("Lunch 300")).toBe("goa");
  expect(pick("Lunch 300", { here: "flat" })).toBe("flat");
  // One friend is a tab with them, unless a group with them is open.
  expect(pick("Swiggy 450 with sara")).toBe("sara");
  expect(pick("Dinner 450 paid by Sara")).toBe("sara");
  expect(pick("Swiggy 450 with Sara", { here: "goa" })).toBe("goa");
  expect(pick("Swiggy 450 with Sara and Kabir")).toBe("goa");
  expect(pick("Rent 9000 with Zoya and Kabir")).toBe("flat");
  expect(pick("Rent 9000 with Zoya", { here: "goa" })).toBe("flat");
  // Two people are called Sara.
  expect(pick("Lunch 300 with Sara Ali")).toBe("flat");
  expect(pick("Lunch 300 with Sara Ali", { here: "goa" })).toBe("flat");
  // Nobody has them all, or nobody knows them.
  expect(pick("Lunch 300 with Bob", { here: "flat" })).toBe("flat");
  // What was tapped stays.
  expect(pick("Rent 9000 with Zoya", { picked: "goa" })).toBe("goa");
  expect(pick("Lunch 300", { picked: "gone" })).toBe("goa");
  expect(pickGroup([], "Lunch 300", {})).toBeUndefined();
});

const look = (text: string, into = goa, more: { isRefund?: boolean; scanned?: Reading } = {}) => {
  const { draft, strangers } = quickDraft(text, into, { isRefund: false, today, ...more });
  const action = quickAction(draft, into, false);
  return { action, draft, says: describeDraft(draft, into), strangers };
};

test("what is typed becomes an expense", () => {
  const swiggy = look("Swiggy 450 with Sara");
  expect(swiggy.draft).toMatchObject({ amount: "450", category: "food", date: today });
  expect(swiggy.says).toBe("You paid, for you and Sara Khan");
  expect(swiggy.action).toMatchObject({
    does: "add",
    label: "Add, you lend ₹225",
    money: { owed: { "goa-Mira": 22_500, "goa-Sara Khan": 22_500 }, paid: { "goa-Mira": 45_000 } },
  });

  expect(look("Swiggy 450 with Sara and Kabir", flat).says).toBe(
    "You paid, for you, Sara Ali and Kabir",
  );

  const lunch = look("Lunch 300 paid by Sara yesterday");
  expect(lunch.draft.date).toBe("2026-12-30");
  expect(lunch.says).toBe("Sara Khan paid, for everyone");
  expect(lunch.action.label).toBe("Add, you owe ₹100");

  expect(look("Coffee").action).toEqual({ does: "wait", label: "Add expense" });
  expect(look("").action.does).toBe("wait");
});

test("a refund goes the other way", () => {
  const { action, says } = look("Amazon 300", goa, { isRefund: true });
  expect(says).toBe("You got it back, for everyone");
  expect(action.label).toBe("Add refund, you owe ₹200");
  expect(look("Amazon 300 paid by Sara", goa, { isRefund: true }).action.label).toBe(
    "Add refund, you get ₹100",
  );
});

test("a usual split counts unless people are named", () => {
  const split = place("split", ["Sara"], {
    defaultSplit: { mode: "percent", weights: { "split-Mira": 7500, "split-Sara": 2500 } },
  });
  expect(look("Rent 1000", split).action.label).toBe("Add, you lend ₹250");
  expect(look("Rent 1000", split).says).toBe("You paid, with the usual split");
  expect(look("Rent 1000 with Sara", split).action.label).toBe("Add, you lend ₹500");
});

test("a name nobody has is never dropped in silence", () => {
  expect(look("Swiggy 450 with Sara and Bob").strangers).toEqual(["Bob"]);
  expect(look("Swiggy 450 with Zoya").strangers).toEqual(["Zoya"]);
  expect(look("Dinner 90 paid by Bob, split with me").strangers).toEqual(["Bob"]);
  expect(look("Bob paid 90 for lunch").strangers).toEqual(["Bob"]);
  for (const text of [
    "Swiggy 450 with Sara, Kabir and me",
    "Swiggy with Sara 450",
    "Dinner 90 with everyone",
    "Dinner 90 with the girls",
    "I paid 90 for lunch",
    "Dinner 90 paid by card",
    "Dinner 90 with Sara at Dominos",
  ]) {
    expect([text, look(text).strangers]).toEqual([text, []]);
  }
});

test("another currency waits for its rate", () => {
  const { draft } = look("Museum 90 euros");
  expect(draft.currency).toBe("EUR");
  expect(quickAction(draft, goa, true)).toEqual({ does: "wait", label: "Getting the rate…" });
  expect(quickAction(draft, goa, false)).toEqual({ does: "open", label: "Enter the rate" });
  expect(quickAction({ ...draft, rate: "100" }, goa, false)).toMatchObject({
    does: "add",
    label: "Add, you lend €60",
    money: { amount: 9000, groupAmount: 900_000 },
  });
});

test("a scanned receipt, with what is typed next to it on top", () => {
  const scanned: Reading = {
    currency: "INR",
    date: "2026-12-29",
    items: [],
    payer: null,
    sharedBy: null,
    title: "Cafe Leela",
    total: "600",
  };
  const plain = look("", goa, { scanned });
  expect(plain.draft).toMatchObject({ amount: "600", date: "2026-12-29", title: "Cafe Leela" });
  expect(look("with Sara", goa, { scanned }).draft).toMatchObject({
    amount: "600",
    included: ["goa-Mira", "goa-Sara Khan"],
    title: "Cafe Leela",
  });

  const withItems = { ...scanned, items: [{ name: "Dosa", price: "600" }] };
  expect(look("", goa, { scanned: withItems }).action).toEqual({
    does: "open",
    label: "Check the items",
  });
  expect(look("Breakfast 500", goa, { scanned: withItems }).action.does).toBe("add");
});
