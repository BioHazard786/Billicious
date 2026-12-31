import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";

import Cool from "@/components/cats/cool";
import Resting from "@/components/cats/resting";
import Thrilled from "@/components/cats/thrilled";
import Waving from "@/components/cats/waving";
import { CategoryCircle } from "@/components/category-circle";
import { Segments } from "@/components/choices";
import { ExpenseRow } from "@/components/expense-row";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { NoSpending } from "@/components/spending/no-spending";
import { Section } from "@/components/spending/section";
import { SpendingStory } from "@/components/spending/story";
import { useMySpending } from "@/hooks/use-my-spending";
import { formatMoney } from "@/lib/money/format";
import { showDay } from "@/lib/show-date";
import { REGULAR_MONTHS, costsOf, regularsOf, sum, totalsBy, type Cost } from "@/lib/spending";
import { groupTitle, useTones, type GroupSummary } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/spending")({ component: Spending });

/** Your own share of everything, across all groups. */
function Spending() {
  const leave = useLeave({ to: "/" });
  const spending = useMySpending();
  const [chosen, setCurrency] = useState<string>();
  // Currencies are never added together, so one is shown at a time.
  const shown = spending.find(({ currency }) => currency === chosen) ?? spending[0];

  return (
    <Page narrow>
      <div className="contents" style={{ "--tone": "var(--color-lime)" } as CSSProperties}>
        <BackBar leave={leave} title="Your spending" />
        {spending.length > 1 && shown ? (
          <Segments
            label="Currency"
            onChange={setCurrency}
            options={spending.map(({ currency }) => ({ label: currency, value: currency }))}
            value={shown.currency}
          />
        ) : null}
        {shown ? <Mine key={shown.currency} {...shown} /> : <NoSpending />}
      </div>
    </Page>
  );
}

const Mine = ({ currency, groups }: { currency: string; groups: GroupSummary[] }) => {
  const byId = new Map(groups.map((summary) => [summary.group.id, summary]));
  const rows = new Map(
    groups.flatMap(({ expenses }) => expenses.map((expense) => [expense.id, expense])),
  );
  const costs = groups
    .flatMap(({ expenses, group, me }) => costsOf(expenses, me.id, group.categories))
    .toSorted((a, b) => b.date.localeCompare(a.date));

  return (
    <SpendingStory
      costs={costs}
      currency={currency}
      showCost={({ amount, date, groupId, id }) => {
        const summary = byId.get(groupId)!;
        return (
          <ExpenseRow
            expense={rows.get(id)!}
            groupCurrency={currency}
            meId={summary.me.id}
            members={summary.members}
            own={summary.group.categories}
            second={`${groupTitle(summary)}, ${showDay(date)}`}
            side={{ amount, label: "your share" }}
          />
        );
      }}
    >
      {(picked) => (
        <>
          <ByGroup
            byId={byId}
            costs={picked ? costs.filter(({ month }) => month === picked) : costs}
            currency={currency}
          />
          <Regulars costs={costs} currency={currency} />
        </>
      )}
    </SpendingStory>
  );
};

/** Each group has one, as on Home, if its part of the bar is wide enough. */
const CATS = [Cool, Waving, Thrilled, Resting];
const WIDE = 0.15;

/** One bar cut into the colors the groups have everywhere else. */
const ByGroup = ({
  byId,
  costs,
  currency,
}: {
  byId: Map<string, GroupSummary>;
  costs: Cost[];
  currency: string;
}) => {
  const tones = useTones();
  const totals = totalsBy(costs, ({ groupId }) => groupId);
  const parts = totals.filter(({ amount }) => amount > 0);
  if (totals.length < 2) return null;
  return (
    <Section title="By group">
      <div aria-hidden="true" className="flex h-32 items-end gap-1">
        {parts.map(({ amount, key }, at) => {
          const Cat = CATS[at % CATS.length]!;
          return (
            <span
              className="relative h-20 min-w-1.5 rounded-md tone first:rounded-l-[2rem] last:rounded-r-[2rem]"
              key={key}
              style={{ "--tone": tones.get(key), flex: `${amount} 0 0` } as CSSProperties}
            >
              {amount / sum(parts) > WIDE ? (
                <Cat className="absolute bottom-full left-1/2 h-12 -translate-x-1/2 [--fur:var(--surface)]" />
              ) : null}
            </span>
          );
        })}
      </div>
      <ul className="mt-3">
        {totals.map(({ amount, key }) => (
          <li key={key}>
            <Link
              className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-2.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              params={{ groupId: key }}
              to="/groups/$groupId"
            >
              <span
                aria-hidden="true"
                className="size-5 shrink-0 rounded-md"
                style={{ backgroundColor: tones.get(key) }}
              />
              <span className="min-w-0 flex-1 truncate font-medium">
                {groupTitle(byId.get(key)!)}
              </span>
              <span className="font-medium tabular-nums">{formatMoney(amount, currency)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
};

/** Where you keep going back to, with a tiny bar for each month. */
const Regulars = ({ costs, currency }: { costs: Cost[]; currency: string }) => {
  const regulars = regularsOf(costs);
  if (regulars.length === 0) return null;
  return (
    <Section hint={`Over the last ${REGULAR_MONTHS} months.`} title="Your regulars">
      <ul className="flex flex-col gap-4">
        {regulars.map(({ amount, count, key, look, months }) => {
          const most = Math.max(...months, 1);
          return (
            <li className="flex items-center gap-3" key={key}>
              <CategoryCircle look={look} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{look.label}</span>
                <span className="block text-sm text-muted-foreground tabular-nums">
                  {count} times, {formatMoney(amount, currency)}
                </span>
              </span>
              <span aria-hidden="true" className="flex h-12 items-end gap-1">
                {months.map((one, at) => (
                  <span
                    className={cn(
                      "w-2.5 rounded-full",
                      at === months.length - 1 ? "bg-chart-1" : "bg-lime dark:bg-lime/40",
                    )}
                    // An empty month keeps its place as a thin line.
                    key={at}
                    style={{ height: `max(0.625rem, ${Math.max(0, one / most) * 100}%)` }}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
};
