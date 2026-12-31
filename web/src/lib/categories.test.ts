import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import {
  CATEGORIES,
  ICONS,
  guessPlace,
  inkOn,
  lookOf,
  placeLike,
  placeName,
  placeNamed,
  placeOf,
  putOwn,
  type OwnCategory,
} from "@/lib/categories";

const mess: OwnCategory = {
  color: "#a9bbf5",
  hidden: false,
  icon: "bowl-food",
  id: "own-aaaaaaaaaaaa",
  name: "Hostel mess",
  parent: "food",
};
const band: OwnCategory = {
  color: "#c9b8e8",
  hidden: false,
  icon: "guitar",
  id: "own-bbbbbbbbbbbb",
  name: "The band",
  parent: null,
};
const amps: OwnCategory = { ...band, id: "own-cccccccccccc", name: "Amps", parent: band.id };
const own = [mess, band, amps];

const guess = (title: string) => {
  const { category, sub } = guessPlace(title);
  return `${category}/${sub}`;
};

test("every icon is in the file, and nothing in it is unused", () => {
  const file = readFileSync("public/categories.svg", "utf8");
  expect([...file.matchAll(/<symbol id="([^"]+)"/g)].map(([, id]) => id!)).toEqual(ICONS);
});

test("keys fit the contract and brands stand out", () => {
  for (const [category, { color, subs }] of Object.entries(CATEGORIES)) {
    expect(category).toMatch(/^[a-z]{2,20}$/);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    const labels = Object.values(subs).map(({ label }) => label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const [key, sub] of Object.entries(subs)) {
      expect(key).toMatch(/^[a-z0-9-]{2,30}$/);
      // Without an icon it shows a letter, which only a brand's color explains.
      expect(Boolean(sub.icon ?? sub.color)).toBe(true);
    }
  }
});

test("every brand is found by its plain name", () => {
  for (const [category, { subs }] of Object.entries(CATEGORIES)) {
    for (const [key, { color, label }] of Object.entries(subs)) {
      // Amazon is a shop before it is a wallet.
      if (color && category !== "topup") expect(guess(label)).toBe(`${category}/${key}`);
    }
  }
});

test("a brand beats a word, and the longest name wins", () => {
  expect(
    ["Swiggy dinner", "Swiggy Instamart", "metro card", "Gas/fuel", "Cafés in Goa"].map(guess),
  ).toEqual([
    "food/swiggy",
    "groceries/instamart",
    "transport/metro",
    "transport/fuel",
    "food/eating-out",
  ]);
  expect(["Car insurance", "Bike EMI", "Dog food", "Office rent", "Taxes"].map(guess)).toEqual([
    "insurance/vehicle",
    "emi/vehicle",
    "pets/food",
    "business/rent",
    "tax/",
  ]);
  expect(["", "Payment", "Zoya's thing"].map(guess)).toEqual(["general/", "general/", "general/"]);
});

test("a name that is also a word needs something that fits", () => {
  expect(
    ["Apple pie", "Pizza slice", "Taxi in the district", "Dinner with Claude"].map(guess),
  ).toEqual(["food/sweets", "food/fast-food", "transport/cab", "food/dinner"]);
  expect(
    ["Apple music", "Slice card bill", "Ola cab", "District movie tickets"].map(guess),
  ).toEqual(["subscription/apple", "credit/slice", "transport/ola", "fun/district"]);
});

test("an old expense shows what its title says, a new one what was picked", () => {
  const old = { category: "food", title: "Swiggy" };
  expect(lookOf(old).label).toBe("Swiggy");
  expect(lookOf({ ...old, sub: null }).label).toBe("Swiggy");
  expect(lookOf({ ...old, sub: "" }).label).toBe("Food & Drinks");
  expect(lookOf({ ...old, category: "transport" }).label).toBe("Transport");
  expect(lookOf({ category: "travel", title: "Hotel deposit" }).label).toBe("Hotel");
  // Changed by an app that knows only main categories.
  expect(placeOf({ category: "travel", sub: "swiggy" })).toEqual({ category: "travel", sub: "" });
  expect(lookOf({ category: "own-gone", sub: "own-gone" }).label).toBe("Misc");
  expect(lookOf({ category: "toString", sub: "constructor" }).label).toBe("Misc");
});

test("a group's own categories, also once they are removed", () => {
  const hidden = own.map((one) => ({ ...one, hidden: true }));
  for (const all of [own, hidden]) {
    const row = { category: "food", sub: mess.id };
    expect(placeName(row, all)).toBe("Food & Drinks › Hostel mess");
    expect(placeNamed(placeName(row, all), all)).toEqual(row);
    const second = { category: band.id, sub: amps.id };
    expect(placeName(second, all)).toBe("The band › Amps");
    expect(placeNamed("The band › Amps", all)).toEqual(second);
  }
  expect(placeNamed("Dining out", own)).toBeNull();
});

test("one can be added, changed and brought back, but not twice or in the wrong place", () => {
  const add = (change: Partial<OwnCategory>, list = own) =>
    putOwn(list, { ...mess, id: "own-dddddddddddd", name: "Mess 2", ...change });
  expect(add({})[0]).toHaveLength(4);
  for (const wrong of [
    { name: "hostel MESS" },
    { name: "Swiggy" },
    { name: "Groceries", parent: null },
    { parent: "nonsense" },
    // Only two levels.
    { parent: mess.id },
  ]) {
    expect([add(wrong)[0], typeof add(wrong)[1]]).toEqual([own, "string"]);
  }
  const removed = [{ ...mess, hidden: true }, band];
  expect(add({ parent: "food" }, removed)[1]).toBeNull();
  // Its place stays, whatever is asked for.
  expect(putOwn(removed, { ...mess, name: "Canteen", parent: "home" })[0][0]).toEqual({
    ...mess,
    name: "Canteen",
  });
  const full = Array.from({ length: 50 }, (_, at) => ({ ...mess, id: `own-${at}`, name: `${at}` }));
  expect(add({}, full)[1]).toContain("more categories");
  expect(add({}, [{ ...full[0]!, hidden: true }, ...full.slice(1)])[1]).toBeNull();
});

test("a title goes where it went last time in this group", () => {
  const rows = [
    { category: "food", kind: "payment", sub: "", title: "Thursday" },
    { category: "food", kind: "expense", sub: mess.id, title: "Thursday " },
    { category: "home", kind: "expense", sub: "", title: "thursday" },
    { category: "general", kind: "expense", sub: "", title: "Taxi" },
  ];
  expect(placeLike("thursday", rows, own)).toEqual({ category: "food", sub: mess.id });
  expect(placeLike("Taxi", rows, own)).toEqual({ category: "transport", sub: "cab" });
  expect(placeLike("Thursday", rows, [{ ...mess, hidden: true }]).category).toBe("general");
});

test("ink is dark on pastels and white on dark brands", () => {
  for (const color of ["#a9bbf5", "#f8cb46"]) expect(inkOn(color)).toBe("var(--color-forest)");
  for (const color of ["#000000", "#950edb"]) expect(inkOn(color)).toBe("#ffffff");
});
