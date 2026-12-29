import { Navigate, createFileRoute } from "@tanstack/react-router";

import { ExpenseEditor } from "@/components/expense-editor";
import { useCurrentGroup } from "@/components/group-context";
import { GroupGate } from "@/components/group-gate";

export const Route = createFileRoute("/_app/groups/$groupId/repeating/$ruleId")({
  component: () => (
    <GroupGate>
      <EditRule />
    </GroupGate>
  ),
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
