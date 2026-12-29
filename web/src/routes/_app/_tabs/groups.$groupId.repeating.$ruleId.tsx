import { Navigate, createFileRoute } from "@tanstack/react-router";

import { ExpenseEditor } from "@/components/expense-editor";
import { useCurrentGroup } from "@/components/group-context";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/repeating/$ruleId")({
  component: EditRule,
});

function EditRule() {
  const { groupId, ruleId } = Route.useParams();
  const rule = useCurrentGroup().rules.find((row) => row.id === ruleId);
  return rule ? (
    <ExpenseEditor rule={rule} />
  ) : (
    <Navigate params={{ groupId }} replace to="/groups/$groupId/settings" />
  );
}
