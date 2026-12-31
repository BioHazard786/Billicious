import { useState, type ReactNode } from "react";

import { CategoryBands } from "@/components/spending/bands";
import { DaysCalendar } from "@/components/spending/calendar";
import { CostList } from "@/components/spending/cost-list";
import { Headline, firstPeriod } from "@/components/spending/headline";
import { MonthsChart } from "@/components/spending/months";
import { PaceChart } from "@/components/spending/pace";
import { Section } from "@/components/spending/section";
import { showMonthName } from "@/lib/show-date";
import { calendarMonth, paceOf, type Cost } from "@/lib/spending";

/** What a group's Spending page and your own have in common. A chart with nothing to say is left out. */
export const SpendingStory = ({
  children,
  costs,
  currency,
  monthBudget,
  ring,
  showCost,
}: {
  /** What comes after, for the picked month or for all time. */
  children: (picked: string | null) => ReactNode;
  /** The latest first. */
  costs: Cost[];
  currency: string;
  /** Only when it is the same people's money as `costs`. */
  monthBudget?: number;
  /** Below the big number. */
  ring?: ReactNode;
  showCost: (cost: Cost) => ReactNode;
}) => {
  const [chosen, setPicked] = useState<string | null>();
  const picked = chosen === undefined ? firstPeriod(costs) : chosen;
  const pace = paceOf(costs);
  const days = calendarMonth(costs, picked);
  const showCosts = (list: Cost[]) => <CostList costs={list} showCost={showCost} />;

  return (
    <>
      <Headline costs={costs} currency={currency} onPick={setPicked} picked={picked} />
      {ring}
      {new Set(costs.map(({ month }) => month)).size > 1 ? (
        <Section title="Months">
          <MonthsChart costs={costs} currency={currency} onPick={setPicked} picked={picked} />
        </Section>
      ) : null}
      {pace && (!picked || picked === pace.month) ? (
        <Section hint="What was spent up to each day." title="Pace">
          <PaceChart budget={monthBudget} currency={currency} pace={pace} />
        </Section>
      ) : null}
      {days ? (
        <Section title={`Days of ${showMonthName(days)}`}>
          <DaysCalendar
            costs={costs}
            currency={currency}
            key={days}
            month={days}
            showCosts={showCosts}
          />
        </Section>
      ) : null}
      <Section title="Categories">
        <CategoryBands
          costs={picked ? costs.filter(({ month }) => month === picked) : costs}
          currency={currency}
          showCosts={showCosts}
        />
      </Section>
      {children(picked)}
    </>
  );
};
