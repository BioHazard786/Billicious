import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn, type People } from "@/components/expense-row";
import { formatMoney } from "@/lib/money/format";
import type { byPerson } from "@/lib/spending";

/** The face takes up the start, so zero is where it ends. */
const along = (part: number) =>
  `calc(3.5rem + (100% - 3.5rem) * ${Math.min(Math.max(part, 0), 1)})`;

/** A pill for everyone, filled by what they paid, with a mark where their share is. */
export const PeopleBars = ({
  currency,
  meId,
  members,
  people,
}: {
  currency: string;
  meId: string;
  members: People;
  people: ReturnType<typeof byPerson>;
}) => {
  const most = Math.max(...people.flatMap(({ paid, share }) => [paid, share]), 1);
  const money = (amount: number) => formatMoney(amount, currency);
  return (
    <ul className="flex flex-col gap-5">
      {people.map(({ id, paid, share }) => {
        const member = members.get(id);
        return (
          <li key={id}>
            <span className="flex items-baseline justify-between gap-3 px-1 pb-2.5">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{nameIn(members, id, meId)}</span>
                <span className="ml-2 text-sm text-muted-foreground tabular-nums">
                  Share {money(share)}
                </span>
              </span>
              <span className="shrink-0 type-display text-xl tabular-nums">
                <span className="sr-only">, paid </span>
                {money(paid)}
              </span>
            </span>
            <span className="relative block h-14 overflow-hidden rounded-full bg-card">
              <span
                className="absolute inset-y-0 left-0 rounded-full tone"
                style={{ width: along(paid / most) }}
              />
              <EntityAvatar
                className="absolute top-1.5 left-1.5 size-11 ring-2 ring-background"
                id={member?.userId ?? id}
                image={member?.image}
              />
              <span
                aria-hidden="true"
                className="absolute inset-y-2.5 -ml-1.5 w-1.5 rounded-full bg-foreground"
                style={{ left: along(share / most) }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
};
