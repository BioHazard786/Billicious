import { useState } from "react";

import { CategoryCircle, CategoryIcon } from "@/components/category-circle";
import { useCurrentGroup } from "@/components/group-context";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { describeError } from "@/lib/api";
import {
  OWN_ICONS,
  PASTELS,
  allMains,
  lookOf,
  putOwn,
  type OwnCategory,
  type Place,
} from "@/lib/categories";
import { MAX_CATEGORY_NAME } from "@/lib/ops";
import { saveCategory } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";

const newId = () => `own-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

/** Makes a category for this group, or changes one. It goes inside an overlay. */
export const CategoryForm = ({
  before,
  name: typed = "",
  onSaved,
  parent: given = null,
}: {
  before?: OwnCategory;
  /** What was searched for without a result. */
  name?: string;
  onSaved: (place: Place) => void;
  /** The main category it was opened from. */
  parent?: string | null;
}) => {
  const store = useStore();
  const { group } = useCurrentGroup();
  const own = group.categories;
  const mains = allMains(own);
  const colorOf = (key: string | null) =>
    key ? lookOf({ category: key, sub: "" }, own).color : PASTELS[0]!.color;

  const [id] = useState(() => before?.id ?? newId());
  const [name, setName] = useState(before?.name ?? typed);
  const [parent, setParent] = useState(before ? before.parent : given);
  const [icon, setIcon] = useState(before?.icon ?? "sparkle");
  // Follows the main category until someone picks one.
  const [paint, setPaint] = useState(before?.color ?? null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const color = paint ?? colorOf(parent);
  const paints = PASTELS.some((one) => one.color === color)
    ? PASTELS
    : [{ color, name: "The same as its category" }, ...PASTELS];

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // It can lie over the expense form, which must not be sent with it.
    event.stopPropagation();
    const category = { color, icon, id, name: name.trim(), parent };
    const [, problem] = putOwn(own, category);
    if (!category.name || problem) {
      setFailure(problem ?? "Give it a name.");
      return;
    }
    setBusy(true);
    try {
      await saveCategory(store, group, category);
      onSaved(parent ? { category: parent, sub: id } : { category: id, sub: "" });
    } catch (error) {
      setFailure(describeError(error));
      setBusy(false);
    }
  };

  return (
    <form className="px-5 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="category-name">Name</FieldLabel>
          <div className="flex items-center gap-3">
            <CategoryCircle look={{ color, icon, label: name }} />
            <Input
              autoComplete="off"
              autoFocus
              id="category-name"
              maxLength={MAX_CATEGORY_NAME}
              onChange={(event) => {
                setName(event.currentTarget.value);
                setFailure("");
              }}
              placeholder="Hostel mess"
              value={name}
            />
          </div>
        </Field>
        {before ? null : (
          <Field>
            <FieldLabel htmlFor="category-parent">Part of</FieldLabel>
            <NativeSelect
              id="category-parent"
              onChange={(event) => setParent(event.currentTarget.value || null)}
              value={parent ?? ""}
            >
              <NativeSelectOption value="">Nothing, it’s a main category</NativeSelectOption>
              {mains.map(({ key, label }) => (
                <NativeSelectOption key={key} value={key}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <FieldDescription>Everyone in the group can use it.</FieldDescription>
          </Field>
        )}
        <FieldSet>
          <FieldLegend variant="label">Color</FieldLegend>
          <div className="flex flex-wrap gap-3">
            {paints.map((one) => (
              <label
                className="size-9 rounded-full ring-foreground ring-offset-2 ring-offset-background has-checked:ring-2 has-focus-visible:outline-3 has-focus-visible:outline-ring/60"
                key={one.color}
                style={{ backgroundColor: one.color }}
              >
                <input
                  aria-label={one.name}
                  checked={one.color === color}
                  className="sr-only"
                  name="category-color"
                  onChange={() => setPaint(one.color)}
                  type="radio"
                />
              </label>
            ))}
          </div>
        </FieldSet>
        <FieldSet>
          <FieldLegend variant="label">Icon</FieldLegend>
          <div className="grid h-56 grid-cols-6 content-start gap-1 overflow-y-auto rounded-3xl bg-muted p-2 sm:grid-cols-8">
            {OWN_ICONS.map((one) => (
              <label
                className="relative flex aspect-square items-center justify-center rounded-2xl has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-3 has-focus-visible:outline-ring/60"
                key={one}
              >
                <input
                  aria-label={one.replaceAll("-", " ")}
                  checked={one === icon}
                  className="sr-only"
                  name="category-icon"
                  onChange={() => setIcon(one)}
                  type="radio"
                />
                <CategoryIcon className="size-6" name={one} />
              </label>
            ))}
          </div>
        </FieldSet>
        {failure ? (
          <Alert variant="destructive">
            <AlertTitle>{failure}</AlertTitle>
          </Alert>
        ) : null}
        <Button disabled={busy} size="lg" type="submit">
          {before ? "Save" : "Add category"}
        </Button>
      </FieldGroup>
    </form>
  );
};
