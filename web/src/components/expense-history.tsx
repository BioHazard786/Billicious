import { ArrowRightIcon, CheckIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { History } from "@/api/history";
import { nameIn } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { ListHeading } from "@/components/page";
import type { Version } from "@/db/schema";
import { api } from "@/lib/api";
import { CATEGORIES, type Category } from "@/lib/categories";
import { changesBetween, type FieldChange } from "@/lib/changes";
import { showTime } from "@/lib/show-date";
import type { Expense } from "@/lib/store/store";

interface Entry {
  changes: FieldChange[];
  text: string;
  time: number;
}

/**
 * Who did what to an expense. The device knows who added it and who touched it last. What was
 * different before stays on the server, so it is loaded only when someone looks.
 */
export const ExpenseHistory = ({ expense }: { expense: Expense }) => {
  const { me, members } = useCurrentGroup();
  const [loaded, setLoaded] = useState<Version[]>([]);
  const { id, seq } = expense;
  const isTouched = expense.updatedAt !== expense.createdAt;

  useEffect(() => {
    if (!isTouched || !navigator.onLine) return;
    // Without it the short version below stays.
    api<History>("GET", `expenses/${encodeURIComponent(id)}/history`).then(
      ({ versions }) => setLoaded(versions),
      console.warn,
    );
  }, [id, isTouched, seq]);

  // An edit that hasn't been sent yet is newer than what the server knows.
  const isCurrent = loaded.at(-1)?.lastOpId === expense.lastOpId;
  const [first = expense, ...later] = isCurrent ? loaded : [expense];
  const by = (userId: string) => {
    const member = [...members.values()].find((person) => person.userId === userId);
    return member ? nameIn(members, member.id, me.id, "you") : "someone";
  };

  const entries: Entry[] = [
    {
      changes: [],
      // A repeating expense has nobody pressing the button.
      text: id.includes(":") ? "Added automatically" : `Added by ${by(first.createdBy)}`,
      time: first.createdAt,
    },
  ];
  if (first.updatedAt !== first.createdAt) {
    entries.push({ changes: [], text: `Changed by ${by(first.updatedBy)}`, time: first.updatedAt });
  }
  let before: Version = first;
  for (const version of later) {
    const did = version.deletedAt ? "Deleted" : before.deletedAt ? "Restored" : "Changed";
    entries.push({
      changes: changesBetween(before, version, {
        category: (key) => CATEGORIES[key as Category]?.label ?? "General",
        person: (memberId) => nameIn(members, memberId, me.id),
      }),
      text: `${did} by ${by(version.updatedBy)}`,
      time: version.updatedAt,
    });
    before = version;
  }

  return (
    <section className="mt-8">
      <ListHeading>History</ListHeading>
      <ol className="mt-4 flex flex-col gap-5">
        {entries.map(({ changes, text, time }) => (
          <li
            className="relative flex gap-4 not-last:before:absolute not-last:before:top-6 not-last:before:-bottom-4 not-last:before:left-[0.5625rem] not-last:before:w-0.5 not-last:before:bg-border"
            key={text + time}
          >
            <CheckIcon className="mt-0.5 size-5 shrink-0 text-positive" weight="bold" />
            <div className="min-w-0">
              <p className="text-sm text-positive">{showTime(time)}</p>
              <p>{text}</p>
              <ul className="mt-1 text-sm empty:hidden">
                {changes.map(({ from, label, to }) => (
                  <li className="py-0.5 break-words" key={label}>
                    <span className="text-muted-foreground">
                      {label}
                      {to === undefined ? null : ` ${from} `}
                    </span>
                    {to === undefined ? null : (
                      <>
                        <ArrowRightIcon aria-label="to" className="inline size-3" weight="bold" />{" "}
                        <span className="font-semibold">{to}</span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
