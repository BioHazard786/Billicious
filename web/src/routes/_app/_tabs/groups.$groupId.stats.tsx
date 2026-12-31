import { ShareNetworkIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import Sipping from "@/components/cats/sipping";
import { Segments } from "@/components/choices";
import { ExpenseRow } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { CategoryBands } from "@/components/spending/bands";
import { BudgetRing } from "@/components/spending/budget-ring";
import { DaysCalendar } from "@/components/spending/calendar";
import { CostList } from "@/components/spending/cost-list";
import { FlowsChart } from "@/components/spending/flows";
import { Headline, firstPeriod } from "@/components/spending/headline";
import { MonthsChart } from "@/components/spending/months";
import { PaceChart } from "@/components/spending/pace";
import { PeopleBars } from "@/components/spending/people";
import { Section } from "@/components/spending/section";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { showMonthName } from "@/lib/show-date";
import { byPerson, calendarMonth, costsOf, flowsOf, paceOf, type Cost } from "@/lib/spending";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/stats")({ component: Stats });

function Stats() {
  const { expenses, group, me, members } = useCurrentGroup();
  const leave = useLeave({ params: { groupId: group.id }, to: "/groups/$groupId" });
  const { categories: own, currency } = group;
  const [scope, setScope] = useState<"everyone" | "mine">("mine");
  const costs = costsOf(expenses, scope === "everyone" ? null : me.id, own);
  const [chosen, setPicked] = useState<string | null>();
  const picked = chosen === undefined ? firstPeriod(costs) : chosen;

  const isIn = ({ date }: { date: string }) => !picked || date.startsWith(picked);
  const shown = costs.filter(isIn);
  const rows = expenses.filter(isIn);
  const pace = paceOf(costs);
  const days = calendarMonth(costs, picked);
  const people = byPerson(rows);
  const { flows, series } = flowsOf(rows, own);
  const hasFlows =
    people.length > 2 && new Set(flows.map(({ from }) => from)).size > 1 && series.length > 1;

  const byId = new Map(expenses.map((expense) => [expense.id, expense]));
  const showCosts = (list: Cost[]) => (
    <CostList
      costs={list}
      showCost={({ id }) => (
        <ExpenseRow
          expense={byId.get(id)!}
          groupCurrency={currency}
          meId={me.id}
          members={members}
          own={own}
        />
      )}
    />
  );

  return (
    <Page narrow>
      <BackBar leave={leave} title="Spending" />
      {expenses.every(({ kind }) => kind === "payment") ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <Sipping className="h-40 text-forest dark:text-lime" />
            </EmptyMedia>
            <EmptyDescription>Add an expense to see where the money goes.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div>
            <Segments
              label="Whose spending"
              onChange={setScope}
              options={[
                { label: "Your share", value: "mine" },
                { label: "Whole group", value: "everyone" },
              ]}
              value={scope}
            />
          </div>
          <Headline costs={costs} currency={currency} onPick={setPicked} picked={picked} />
          <BudgetRing />
          {new Set(costs.map(({ month }) => month)).size > 1 ? (
            <Section title="Months">
              <MonthsChart costs={costs} currency={currency} onPick={setPicked} picked={picked} />
            </Section>
          ) : null}
          {pace && (!picked || picked === pace.month) ? (
            <Section hint="What was spent up to each day." title="Pace">
              <PaceChart
                budget={
                  scope === "everyone" && group.budget?.period === "month"
                    ? group.budget.amount
                    : undefined
                }
                currency={currency}
                pace={pace}
              />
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
            <CategoryBands costs={shown} currency={currency} showCosts={showCosts} />
          </Section>
          {people.length > 1 ? (
            <Section hint="What everyone in the group spent." title="People">
              <PeopleBars currency={currency} meId={me.id} members={members} people={people} />
            </Section>
          ) : null}
          {hasFlows ? (
            <Section title="Who paid for what">
              <FlowsChart
                currency={currency}
                flows={flows}
                meId={me.id}
                members={members}
                series={series}
              />
            </Section>
          ) : null}
          <Link
            className={buttonVariants({
              className: "mt-10 w-full",
              size: "lg",
              variant: "secondary",
            })}
            search={(now) => ({ ...now, open: "recap" })}
            to="."
          >
            <ShareNetworkIcon data-icon="inline-start" weight="bold" />
            Share a recap
          </Link>
        </>
      )}
    </Page>
  );
}
