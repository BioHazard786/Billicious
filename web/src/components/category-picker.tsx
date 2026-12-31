import { DotsNineIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { CategoryCircle } from "@/components/category-circle";
import { CategoryForm } from "@/components/category-form";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar, OverlayFrame, useClose } from "@/components/overlay";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  allMains,
  lookOf,
  placeOf,
  subsOf,
  type Look,
  type OwnCategory,
  type Place,
} from "@/lib/categories";
import type { Expense } from "@/lib/store/store";
import { cn } from "@/lib/utils";

const QUICK = 8;
/** Offered until a group has habits of its own. */
const COMMON = ["food", "groceries", "transport", "shopping", "bills", "fun", "travel", "home"];

const isSame = (a: Place, b: Place) => a.category === b.category && a.sub === b.sub;

/** The places this group uses most, topped up with common ones. */
const usualPlaces = (expenses: Expense[], own: OwnCategory[]) => {
  const pickable = new Set(
    allMains(own).flatMap(({ key }) => [
      `${key}/`,
      ...subsOf(key, own).map((sub) => `${key}/${sub.key}`),
    ]),
  );
  const counts = new Map<string, number>();
  for (const expense of expenses) {
    if (expense.kind === "payment") continue;
    const { category, sub } = placeOf(expense, own);
    const key = `${category}/${sub}`;
    // One that was removed stays on its expenses, but isn't offered again.
    if (key !== "general/" && pickable.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const used = [...counts].toSorted(([, a], [, b]) => b - a).map(([key]) => key);
  return [...new Set([...used, ...COMMON.map((key) => `${key}/`)])]
    .slice(0, QUICK)
    .map((key): Place => {
      const [category = "", sub = ""] = key.split("/");
      return { category, sub };
    });
};

const Tile = ({
  isPicked,
  look,
  onPick,
}: {
  isPicked: boolean;
  look: Look;
  onPick: () => void;
}) => (
  <button
    aria-pressed={isPicked}
    className="group flex w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl text-center text-xs text-muted-foreground outline-none aria-pressed:font-semibold aria-pressed:text-foreground"
    onClick={onPick}
    type="button"
  >
    <CategoryCircle
      className="ring-foreground ring-offset-2 ring-offset-background group-focus-visible:outline-3 group-focus-visible:outline-ring/60 group-aria-pressed:ring-2"
      look={look}
    />
    <span className="line-clamp-2 w-full [overflow-wrap:anywhere]">{look.label}</span>
  </button>
);

const NewTile = ({ onClick }: { onClick: () => void }) => (
  <li>
    <button
      className="group flex w-full flex-col items-center gap-1.5 text-center text-xs text-muted-foreground outline-none"
      onClick={onClick}
      type="button"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground group-focus-visible:outline-3 group-focus-visible:outline-ring/60">
        <PlusIcon className="size-1/2" />
      </span>
      New category
    </button>
  </li>
);

const GRID = "grid grid-cols-4 gap-x-2 gap-y-4";

const AllCategories = ({
  onChange,
  own,
  value,
}: {
  onChange: (place: Place) => void;
  own: OwnCategory[];
  value: Place;
}) => {
  const close = useClose();
  const [search, setSearch] = useState("");
  const [inside, setInside] = useState<string | null>(null);
  const [isMaking, setIsMaking] = useState(false);

  const mains = allMains(own);
  const main = mains.find(({ key }) => key === inside);
  const pick = (place: Place) => {
    onChange(place);
    close();
  };
  const tile = (look: Look, place: Place) => (
    <li key={`${place.category}/${place.sub}`}>
      <Tile isPicked={isSame(place, value)} look={look} onPick={() => pick(place)} />
    </li>
  );

  const wanted = search.trim().toLowerCase();
  const matches = (label: string) => label.toLowerCase().includes(wanted);
  const found = wanted
    ? mains.flatMap((one) => [
        ...(matches(one.label) ? [tile(one, { category: one.key, sub: "" })] : []),
        ...subsOf(one.key, own)
          .filter(({ label }) => matches(label))
          .map((sub) => tile(sub, { category: one.key, sub: sub.key })),
      ])
    : [];

  if (isMaking) {
    return (
      <>
        <OverlayBar onBack={() => setIsMaking(false)} title="New category" />
        <CategoryForm name={search.trim()} onSaved={pick} parent={inside} />
      </>
    );
  }
  if (main) {
    return (
      <>
        <OverlayBar onBack={() => setInside(null)} title={main.label} />
        <ul className={cn(GRID, "px-5 pt-1 pb-8")}>
          {tile({ ...main, label: `Any ${main.label}` }, { category: main.key, sub: "" })}
          {subsOf(main.key, own).map((sub) => tile(sub, { category: main.key, sub: sub.key }))}
          <NewTile onClick={() => setIsMaking(true)} />
        </ul>
      </>
    );
  }
  return (
    <>
      <OverlayBar title="Category" />
      <div className="px-5 pt-1 pb-8">
        <Input
          aria-label="Search categories"
          autoComplete="off"
          className="mb-5"
          onChange={(event) => setSearch(event.currentTarget.value)}
          placeholder="Search, such as Swiggy or rent"
          type="search"
          value={search}
        />
        {!wanted ? (
          <ul className={GRID}>
            {mains.map((one) => (
              <li key={one.key}>
                <Tile
                  isPicked={one.key === value.category}
                  look={one}
                  onPick={() => setInside(one.key)}
                />
              </li>
            ))}
            <NewTile onClick={() => setIsMaking(true)} />
          </ul>
        ) : found.length > 0 ? (
          <ul className={GRID}>{found}</ul>
        ) : (
          <div className="flex flex-col items-start gap-4">
            <p className="text-muted-foreground">Nothing matches “{search.trim()}”.</p>
            <Button onClick={() => setIsMaking(true)} type="button" variant="secondary">
              <PlusIcon data-icon="inline-start" weight="bold" />
              Make this category
            </Button>
          </div>
        )}
      </div>
    </>
  );
};

/** What this group uses most, and a way to all of them. */
export const CategoryPicker = ({
  onChange,
  value,
}: {
  onChange: (place: Place) => void;
  value: Place;
}) => {
  const { expenses, group } = useCurrentGroup();
  const [isOpen, setIsOpen] = useState(false);
  // Kept as it was at the start, so nothing moves while someone chooses.
  const [usual] = useState(() => usualPlaces(expenses, group.categories));
  const shown = usual.some((place) => isSame(place, value))
    ? usual
    : [value, ...usual.slice(0, QUICK - 1)];

  return (
    <FieldSet className="gap-3">
      <FieldLegend className="mb-3" variant="label">
        Category
      </FieldLegend>
      <div className="grid grid-cols-5 gap-x-1 gap-y-3 sm:grid-cols-9">
        {shown.map((place) => (
          <Tile
            isPicked={isSame(place, value)}
            key={`${place.category}/${place.sub}`}
            look={lookOf(place, group.categories)}
            onPick={() => onChange(place)}
          />
        ))}
        <button
          aria-haspopup="dialog"
          className="group flex flex-col items-center gap-1.5 text-xs text-muted-foreground outline-none"
          onClick={() => setIsOpen(true)}
          type="button"
        >
          <span className="flex size-12 items-center justify-center rounded-full border border-input/60 text-foreground group-focus-visible:outline-3 group-focus-visible:outline-ring/60">
            <DotsNineIcon className="size-1/2" />
          </span>
          All
        </button>
      </div>
      {isOpen ? (
        <OverlayFrame isSmall onClosed={() => setIsOpen(false)}>
          <AllCategories onChange={onChange} own={group.categories} value={value} />
        </OverlayFrame>
      ) : null}
    </FieldSet>
  );
};
