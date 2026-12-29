import { Outlet, createFileRoute } from "@tanstack/react-router";

import { GroupGate } from "@/components/group-gate";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId")({ component: Group });

function Group() {
  return (
    <GroupGate>
      <Outlet />
    </GroupGate>
  );
}
