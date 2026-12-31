import { ShareNetworkIcon } from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Segments } from "@/components/choices";
import { ExpenseRow, type People } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { useLeave } from "@/components/overlay";
import { BackBar, Page } from "@/components/page";
import { BudgetRing } from "@/components/spending/budget-ring";
import { FlowsChart } from "@/components/spending/flows";
import { NoSpending } from "@/components/spending/no-spending";
import { PeopleBars } from "@/components/spending/people";
import { Section } from "@/components/spending/section";
import { SpendingStory } from "@/components/spending/story";
import { buttonVariants } from "@/components/ui/button";
import type { OwnCategory } from "@/lib/categories";
import { showDay } from "@/lib/show-date";
import { byPerson, costsOf, flowsOf } from "@/lib/spending";
import type { Expense } from "@/lib/store/store";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/stats")({ component: Stats });

function Stats() {
  const { expenses, group, me, members } = useCurrentGroup();
  const leave = useLeave({ params: { groupId: group.id }, to: "/groups/$groupId" });
  const { categories: own, currency } = group;
  const [scope, setScope] = useState<"everyone" | "mine">("mine");
  const isMine = scope === "mine";
  const costs = costsOf(expenses, isMine ? me.id : null, own);
  const byId = new Map(expenses.map((expense) => [expense.id, expense]));

  return (
    <Page narrow>
      <BackBar leave={leave} title="Spending" />
      {expenses.every(({ kind }) => kind === "payment") ? (
        <NoSpending />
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
          <SpendingStory
            costs={costs}
            currency={currency}
            monthBudget={
              !isMine && group.budget?.period === "month" ? group.budget.amount : undefined
            }
            ring={<BudgetRing />}
            showCost={({ amount, date, id }) => (
              <ExpenseRow
                expense={byId.get(id)!}
                groupCurrency={currency}
                meId={me.id}
                members={members}
                own={own}
                second={showDay(date)}
                side={{ amount, label: isMine ? "your share" : "in all" }}
              />
            )}
          >
            {(picked) => (
              <Everyone
                currency={currency}
                meId={me.id}
                members={members}
                own={own}
                rows={picked ? expenses.filter(({ date }) => date.startsWith(picked)) : expenses}
              />
            )}
          </SpendingStory>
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

/** Who paid and who it was for, whichever share is shown above. */
const Everyone = ({
  currency,
  meId,
  members,
  own,
  rows,
}: {
  currency: string;
  meId: string;
  members: People;
  own: OwnCategory[];
  rows: Expense[];
}) => {
  const people = byPerson(rows);
  const { flows, series } = flowsOf(rows, own);
  const payers = new Set(flows.map(({ from }) => from));
  return (
    <>
      {people.length > 1 ? (
        <Section hint="Filled up to what someone paid. The mark is their share." title="People">
          <PeopleBars currency={currency} meId={meId} members={members} people={people} />
        </Section>
      ) : null}
      {people.length > 2 && payers.size > 1 && series.length > 1 ? (
        <Section title="Who paid for what">
          <FlowsChart
            currency={currency}
            flows={flows}
            meId={meId}
            members={members}
            series={series}
          />
        </Section>
      ) : null}
    </>
  );
};
