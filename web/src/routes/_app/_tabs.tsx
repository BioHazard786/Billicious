import { eq, useLiveQuery } from "@tanstack/react-db";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";

import { AppShell } from "@/components/app-shell";
import { DeletedExpenses } from "@/components/deleted-expenses";
import { ExpenseDetail } from "@/components/expense-detail";
import { DebtPicker } from "@/components/debt-picker";
import { GroupGate } from "@/components/group-gate";
import { useGroupId } from "@/components/group-context";
import { InvitePeople } from "@/components/invite-people";
import { NewGroup } from "@/components/new-group";
import { Overlay } from "@/components/overlay";
import { QuickAdd } from "@/components/quick-add";
import { Recap } from "@/components/recap";
import { UpiForm, UsernameForm } from "@/components/profile-form";
import { StatusBanner } from "@/components/status-banner";
import { useStore } from "@/lib/store/hooks";

export const Route = createFileRoute("/_app/_tabs")({
  component: Tabs,
  // What lies over the page, whichever page that is.
  validateSearch: z.object({
    expense: z.string().optional().catch(undefined),
    open: z
      .enum(["add", "deleted", "friend", "group", "invite", "recap", "settle", "upi", "username"])
      .optional()
      .catch(undefined),
    /** With `open: "invite"`: whose place it is for. */
    place: z.string().optional().catch(undefined),
  }),
});

function Tabs() {
  const { expense, open, place } = Route.useSearch();
  const groupId = useGroupId();
  return (
    <AppShell>
      <StatusBanner />
      <Outlet />
      {open ? (
        <Overlay isSmall key={open} parent={{ search: {}, to: "." }}>
          {open === "add" ? (
            <QuickAdd />
          ) : open === "settle" ? (
            <DebtPicker />
          ) : open === "username" ? (
            <UsernameForm />
          ) : open === "upi" ? (
            <UpiForm />
          ) : open === "deleted" ? (
            <GroupGate id={groupId}>
              <DeletedExpenses />
            </GroupGate>
          ) : open === "recap" ? (
            <GroupGate id={groupId}>
              <Recap />
            </GroupGate>
          ) : open === "invite" ? (
            <GroupGate id={groupId}>
              <InvitePeople placeId={place} />
            </GroupGate>
          ) : (
            <NewGroup isFriend={open === "friend"} />
          )}
        </Overlay>
      ) : expense ? (
        <Overlay key={expense} parent={{ search: {}, to: "." }}>
          <AnyExpense id={expense} />
        </Overlay>
      ) : null}
    </AppShell>
  );
}

/** An expense opened outside its group, from a list or the search. */
const AnyExpense = ({ id }: { id: string }) => {
  const store = useStore();
  const { data } = useLiveQuery({
    query: (q) => q.from({ e: store.expenses }).where(({ e }) => eq(e.id, id)),
  });
  // Kept after the expense is deleted, so that closing is up to `ExpenseDetail`.
  const [groupId, setGroupId] = useState(data[0]?.groupId);
  const latest = data[0]?.groupId;
  if (latest && latest !== groupId) setGroupId(latest);
  return (
    <GroupGate id={groupId}>
      <ExpenseDetail id={id} />
    </GroupGate>
  );
};
