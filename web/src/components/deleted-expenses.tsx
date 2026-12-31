import { useEffect, useState } from "react";

import type { Deleted } from "@/api/history";
import Sleeping from "@/components/cats/sleeping";
import { CategoryCircle } from "@/components/category-circle";
import { nameIn, payersOf } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { OverlayBar } from "@/components/overlay";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Loader } from "@/components/ui/loader";
import { toast } from "@/components/ui/toast";
import { api, describeError } from "@/lib/api";
import { lookOf } from "@/lib/categories";
import { formatMoney } from "@/lib/money/format";
import { showTime } from "@/lib/show-date";
import { restoreExpense } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";
import type { Expense, Store } from "@/lib/store/store";

const loadDeleted = async (groupId: string) =>
  (await api<Deleted>("GET", `groups/${groupId}/deleted`)).expenses;

/** Says that something was deleted, with a way back for as long as the message stays. */
export const offerUndo = (store: Store, { groupId, id, kind, title }: Expense) => {
  const undo = async () => {
    toast.close(message);
    try {
      const row = (await loadDeleted(groupId)).find((expense) => expense.id === id);
      if (!row) {
        toast.add({ title: "It is still being deleted. Try it from the group’s settings." });
        return;
      }
      await restoreExpense(store, row);
      toast.add({ title: "It’s back", type: "success" });
    } catch (error) {
      toast.add({ title: describeError(error), type: "error" });
    }
  };
  const message = toast.add({
    actionProps: { children: "Undo", onClick: undo },
    title: kind === "payment" ? "Payment deleted" : `“${title}” deleted`,
    type: "success",
  });
};

/** What was deleted in this group lately. It lives on the server, so this needs a connection. */
export const DeletedExpenses = () => {
  const store = useStore();
  const { group, me, members } = useCurrentGroup();
  const [rows, setRows] = useState<Deleted["expenses"]>();
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState("");
  const groupId = group.id;

  useEffect(() => {
    loadDeleted(groupId).then(setRows, (error: unknown) => setFailure(describeError(error)));
  }, [groupId]);

  const restore = async (row: Deleted["expenses"][number]) => {
    setBusy(row.id);
    try {
      await restoreExpense(store, row);
      setRows((all) => all?.filter(({ id }) => id !== row.id));
    } catch (error) {
      toast.add({ title: describeError(error), type: "error" });
    }
    setBusy("");
  };

  return (
    <>
      <OverlayBar title="Recently deleted" />
      <div className="px-5 pb-8">
        {failure ? (
          <p className="text-muted-foreground">{failure}</p>
        ) : !rows ? (
          <div className="grid min-h-40 place-items-center">
            <Loader />
          </div>
        ) : rows.length === 0 ? (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia>
                <Sleeping className="h-36 text-forest dark:text-lime" />
              </EmptyMedia>
              <EmptyDescription>Nothing was deleted here.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul>
            {rows.map((row) => {
              const author = [...members.values()].find(({ userId }) => userId === row.updatedBy);
              const isPayment = row.kind === "payment";
              return (
                <li key={row.id}>
                  <Item className="px-0" size="sm">
                    <ItemMedia>
                      <CategoryCircle look={lookOf(row, group.categories)} payment={isPayment} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        {isPayment ? `${payersOf(row, members, me.id)} paid` : row.title}{" "}
                        {formatMoney(row.amount, row.currency)}
                      </ItemTitle>
                      <ItemDescription className="line-clamp-none">
                        Deleted by {author ? nameIn(members, author.id, me.id, "you") : "someone"},{" "}
                        {showTime(row.updatedAt)}
                      </ItemDescription>
                    </ItemContent>
                    <Button
                      aria-label={`Restore ${row.title}`}
                      disabled={busy !== ""}
                      onClick={() => restore(row)}
                      size="sm"
                      variant="secondary"
                    >
                      Restore
                    </Button>
                  </Item>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
};
