import { createFileRoute } from "@tanstack/react-router";

import { ExpenseEditor } from "@/components/expense-editor";
import { GroupGate } from "@/components/group-gate";

export const Route = createFileRoute("/_app/groups/$groupId/add")({ component: Add });

function Add() {
  return (
    <GroupGate>
      <ExpenseEditor />
    </GroupGate>
  );
}
