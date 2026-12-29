import { useLiveQuery } from "@tanstack/react-db";
import { createFileRoute } from "@tanstack/react-router";

import NoContent from "@/components/cats/no-content";
import { ExpenseRow } from "@/components/expense-row";
import { Page, PageTitle } from "@/components/page";
import { showTime } from "@/lib/show-date";
import { groupTitle, useStore, useSummaries } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs/activity")({ component: Activity });

const SHOWN = 100;

function Activity() {
  const store = useStore();
  const summaries = new Map(useSummaries().map((summary) => [summary.group.id, summary]));
  const { data: latest } = useLiveQuery({
    query: (q) =>
      q
        .from({ e: store.expenses })
        .orderBy(({ e }) => e.updatedAt, "desc")
        .limit(SHOWN),
  });

  return (
    <Page>
      <PageTitle title="Activity" />
      {latest.length === 0 ? (
        <div className="flex flex-col items-center gap-5 py-16 text-center">
          <NoContent className="h-40 text-forest dark:text-lime" />
          <p className="text-muted-foreground">
            Expenses and payments show up here as they happen.
          </p>
        </div>
      ) : (
        <ul className="mt-4">
          {latest.map((expense) => {
            const summary = summaries.get(expense.groupId);
            if (!summary) return null;
            const { group, me, members } = summary;
            const author = [...members.values()].find(
              (member) => member.userId === expense.updatedBy,
            );
            const who = author?.id === me.id ? "You" : (author?.name ?? "Someone");
            // A repeating expense has nobody pressing the button.
            const did = expense.id.includes(":")
              ? "Added automatically"
              : `${who} ${expense.updatedAt === expense.createdAt ? "added" : "changed"} this`;
            return (
              <li key={expense.id}>
                <ExpenseRow
                  expense={expense}
                  groupCurrency={group.currency}
                  meId={me.id}
                  members={members}
                  second={`${did} in ${groupTitle(summary)}, ${showTime(expense.updatedAt)}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
