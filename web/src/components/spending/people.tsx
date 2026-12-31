import { EntityAvatar } from "@/components/entity-avatar";
import { nameIn, type People } from "@/components/expense-row";
import { formatMoney } from "@/lib/money/format";
import type { byPerson } from "@/lib/spending";

/** Bars to the left for what someone paid, and to the right for what was for them. */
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
  const width = (amount: number) => ({ width: `${Math.max(0, amount / most) * 100}%` });
  const money = (amount: number) => formatMoney(amount, currency);
  return (
    <div>
      <div
        aria-hidden="true"
        className="grid grid-cols-[1fr_3rem_1fr] gap-x-3 pb-2 text-sm text-muted-foreground"
      >
        <span className="text-right">Paid</span>
        <span />
        <span>Their share</span>
      </div>
      <ul className="flex flex-col gap-4">
        {people.map(({ id, paid, share }) => {
          const member = members.get(id);
          return (
            <li className="grid grid-cols-[1fr_3rem_1fr] items-center gap-x-3" key={id}>
              <span className="flex min-w-0 flex-col items-end gap-1.5">
                <span className="text-sm font-medium tabular-nums">
                  <span className="sr-only">{nameIn(members, id, meId)} paid </span>
                  {money(paid)}
                </span>
                <span className="h-3 rounded-l-full bg-chart-1" style={width(paid)} />
              </span>
              <span className="flex flex-col items-center gap-1">
                <EntityAvatar className="size-10" id={member?.userId ?? id} image={member?.image} />
                <span
                  aria-hidden="true"
                  className="max-w-16 truncate text-xs text-muted-foreground"
                >
                  {nameIn(members, id, meId)}
                </span>
              </span>
              <span className="flex min-w-0 flex-col items-start gap-1.5">
                <span className="text-sm font-medium tabular-nums">
                  <span className="sr-only">, share </span>
                  {money(share)}
                </span>
                <span className="h-3 rounded-r-full bg-lime dark:bg-lime/45" style={width(share)} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
