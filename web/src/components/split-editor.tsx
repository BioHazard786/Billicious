import { PlusIcon, TrashIcon } from "@phosphor-icons/react";

import { Segments } from "@/components/choices";
import { EntityAvatar } from "@/components/entity-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { newItem, type Draft, type DraftItem, type SplitMode } from "@/lib/draft";
import { currencyDigits, formatMoney } from "@/lib/money/format";
import { parseUnits } from "@/lib/money/parse";
import type { Amounts } from "@/lib/money/split";
import type { Member } from "@/lib/store/store";
import { cn } from "@/lib/utils";

const MODES: { label: string; value: SplitMode }[] = [
  { label: "Equally", value: "equal" },
  { label: "Exact", value: "exact" },
  { label: "Percent", value: "percent" },
  { label: "Shares", value: "shares" },
  { label: "Items", value: "items" },
];

const Face = ({ className, member }: { className: string; member: Member }) => (
  <EntityAvatar className={className} id={member.userId ?? member.id} image={member.image} />
);

export const SplitEditor = ({
  draft,
  meId,
  members,
  onChange,
  owed,
}: {
  draft: Draft;
  meId: string;
  members: Member[];
  onChange: (change: Partial<Draft>) => void;
  /** Everyone's part once the split works out. */
  owed: Amounts | null;
}) => {
  const { currency, splitMode } = draft;
  const nameOf = (member: Member) => (member.id === meId ? "You" : member.name);

  return (
    <div className="flex flex-col gap-3">
      <Segments
        label="How to split"
        onChange={(mode) => onChange({ splitMode: mode })}
        options={MODES}
        value={splitMode}
      />
      {splitMode === "items" ? (
        <Items draft={draft} members={members} nameOf={nameOf} onChange={onChange} />
      ) : null}
      <ul>
        {members.map((member) => {
          const part = owed?.[member.id];
          const box = splitMode === "equal" || splitMode === "items" ? null : splitMode;
          const inEqual = draft.included.includes(member.id);
          const row = (
            <>
              <Face
                className={cn("size-11", splitMode === "equal" && !inEqual && "opacity-40")}
                member={member}
              />
              <span className="min-w-0 flex-1 truncate font-medium">{nameOf(member)}</span>
              {box === "exact" ? null : (
                <span className="font-semibold tabular-nums">
                  {part ? formatMoney(part, currency) : null}
                </span>
              )}
            </>
          );
          return (
            <li key={member.id}>
              {splitMode === "equal" ? (
                <label className="flex min-h-16 items-center gap-3 py-2">
                  {row}
                  <Checkbox
                    aria-label={`${nameOf(member)} shares this`}
                    checked={inEqual}
                    className="size-6 rounded-lg [&_svg]:size-4"
                    onCheckedChange={(checked) =>
                      onChange({
                        included: checked
                          ? [...draft.included, member.id]
                          : draft.included.filter((id) => id !== member.id),
                      })
                    }
                  />
                </label>
              ) : (
                <div className="flex min-h-16 items-center gap-3 py-2">
                  {row}
                  {box ? (
                    <InputGroup className="h-11 w-28">
                      <InputGroupInput
                        aria-label={`${nameOf(member)}: ${box}`}
                        className="h-full px-3 text-right tabular-nums"
                        inputMode="decimal"
                        onChange={(event) =>
                          onChange({
                            [box]: { ...draft[box], [member.id]: event.currentTarget.value },
                          })
                        }
                        placeholder="0"
                        value={draft[box][member.id] ?? ""}
                      />
                      {box === "percent" ? (
                        <InputGroupAddon align="inline-end">%</InputGroupAddon>
                      ) : null}
                    </InputGroup>
                  ) : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const Items = ({
  draft,
  members,
  nameOf,
  onChange,
}: {
  draft: Draft;
  members: Member[];
  nameOf: (member: Member) => string;
  onChange: (change: Partial<Draft>) => void;
}) => {
  const digits = currencyDigits(draft.currency);
  const total = parseUnits(draft.amount, digits) ?? 0;
  const itemized = draft.items.reduce(
    (all, item) => all + (parseUnits(item.amount, digits) ?? 0),
    0,
  );
  const rest = total - itemized;
  const update = (key: string, change: Partial<DraftItem>) =>
    onChange({
      items: draft.items.map((item) => (item.key === key ? { ...item, ...change } : item)),
    });

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {draft.items.map((item, index) => (
          <li className="flex flex-col gap-3 rounded-3xl bg-card p-4" key={item.key}>
            <div className="flex gap-2">
              <Input
                aria-label={`Item ${index + 1} name`}
                className="h-10 flex-1 bg-background px-3"
                maxLength={120}
                onChange={(event) => update(item.key, { name: event.currentTarget.value })}
                placeholder="Item"
                value={item.name}
              />
              <Input
                aria-label={`Item ${index + 1} price`}
                className="h-10 w-24 bg-background px-3 text-right tabular-nums"
                inputMode="decimal"
                onChange={(event) => update(item.key, { amount: event.currentTarget.value })}
                placeholder="0"
                value={item.amount}
              />
              <Button
                aria-label={`Remove item ${index + 1}`}
                onClick={() =>
                  onChange({ items: draft.items.filter(({ key }) => key !== item.key) })
                }
                size="icon"
                variant="ghost"
              >
                <TrashIcon />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Toggle
                onPressedChange={(pressed) =>
                  update(item.key, { members: pressed ? members.map(({ id }) => id) : [] })
                }
                pressed={members.every(({ id }) => item.members.includes(id))}
                variant="outline"
              >
                Everyone
              </Toggle>
              <ToggleGroup
                aria-label="Shared by"
                className="contents"
                multiple
                onValueChange={(chosen) => update(item.key, { members: chosen })}
                value={item.members}
                variant="outline"
              >
                {members.map((member) => (
                  <ToggleGroupItem
                    className="max-w-full shrink pl-1 not-aria-pressed:[&_[data-slot=avatar]]:opacity-40"
                    key={member.id}
                    value={member.id}
                  >
                    <Face className="size-7" member={member} />
                    <span className="truncate">{nameOf(member)}</span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </li>
        ))}
      </ul>
      <Button
        onClick={() => onChange({ items: [...draft.items, newItem()] })}
        size="lg"
        variant="secondary"
      >
        <PlusIcon data-icon="inline-start" weight="bold" />
        Add item
      </Button>
      {itemized > 0 && total > 0 && rest !== 0 ? (
        <p className="text-sm text-muted-foreground">
          {rest > 0
            ? `${formatMoney(rest, draft.currency)} on top of the items, such as tax and tip, is spread in proportion.`
            : `The items come to ${formatMoney(-rest, draft.currency)} more than the total. The difference is taken off in proportion.`}
        </p>
      ) : null}
    </div>
  );
};
