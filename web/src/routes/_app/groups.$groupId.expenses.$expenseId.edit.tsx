import { Navigate, createFileRoute } from "@tanstack/react-router";

import { ExpenseEditor } from "@/components/expense-editor";
import { useCurrentGroup } from "@/components/group-context";
import { GroupGate } from "@/components/group-gate";

export const Route = createFileRoute("/_app/groups/$groupId/expenses/$expenseId/edit")({
  component: () => (
    <GroupGate>
      <Edit />
    </GroupGate>
  ),
});

function Edit() {
  const { expenseId, groupId } = Route.useParams();
  const { expenses } = useCurrentGroup();
  const expense = expenses.find((row) => row.id === expenseId && row.kind === "expense");
  return expense ? (
    <ExpenseEditor before={expense} />
  ) : (
    <Navigate params={{ groupId }} replace to="/groups/$groupId" />
  );
}
