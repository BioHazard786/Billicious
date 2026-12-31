import { useLiveQuery } from "@tanstack/react-db";

import { ExpenseRow } from "@/components/expense-row";
import { ListHeading } from "@/components/page";
import { today } from "@/lib/dates";
import { showDay } from "@/lib/show-date";
import { groupTitle, useStore, useSummaries } from "@/lib/store/hooks";

/** The latest changes in every group, day by day. */
export const ActivityList = ({ limit }: { limit: number }) => {
  const store = useStore();
  const summaries = new Map(useSummaries().map((summary) => [summary.group.id, summary]));
  const { data: latest } = useLiveQuery({
    query: (q) =>
      q
        .from({ e: store.expenses })
        .orderBy(({ e }) => e.updatedAt, "desc")
        .limit(limit),
  });

  return [...Map.groupBy(latest, (expense) => today(new Date(expense.updatedAt)))].map(
    ([day, expenses]) => (
      <section className="mt-6" key={day}>
        <ListHeading>{showDay(day)}</ListHeading>
        <ul className="mt-1">
          {expenses.map((expense) => {
            const summary = summaries.get(expense.groupId);
            if (!summary) return null;
            const { group, me, members } = summary;
            const author = [...members.values()].find(
              (member) => member.userId === expense.updatedBy,
            );
            const who = author?.id === me.id ? "you" : (author?.name ?? "someone");
            // A repeating expense has nobody pressing the button.
            const did = expense.id.includes(":")
              ? "Added automatically"
              : `${expense.updatedAt === expense.createdAt ? "Added" : "Changed"} by ${who}`;
            return (
              <li key={expense.id}>
                <ExpenseRow
                  expense={expense}
                  groupCurrency={group.currency}
                  meId={me.id}
                  members={members}
                  own={group.categories}
                  second={`${did} ${group.direct ? "with" : "in"} ${groupTitle(summary)}`}
                />
              </li>
            );
          })}
        </ul>
      </section>
    ),
  );
};
