import { createFileRoute } from "@tanstack/react-router";

import { ExpenseDetail } from "@/components/expense-detail";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/expenses/$expenseId/")({
  component: Detail,
});

function Detail() {
  return <ExpenseDetail id={Route.useParams().expenseId} />;
}
