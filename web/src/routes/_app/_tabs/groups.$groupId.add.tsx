import { createFileRoute } from "@tanstack/react-router";

import { ExpenseEditor } from "@/components/expense-editor";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/add")({
  component: () => <ExpenseEditor />,
});
