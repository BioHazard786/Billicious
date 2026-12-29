import { CloudSlashIcon, WarningIcon } from "@phosphor-icons/react";
import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { ApiFailure, describeError } from "@/lib/api";
import type { Op } from "@/lib/ops";
import { reapply } from "@/lib/store/actions";
import { useRejected, useStore, useStoreStatus } from "@/lib/store/hooks";
import type { Rejected } from "@/lib/store/rejected";

const describeOp = (op: Op) => {
  if ("data" in op) return `“${op.data.title}”`;
  if ("name" in op && op.name) return `“${op.name}”`;
  return op.type.endsWith("delete") ? "A deletion" : "A change";
};

const RejectedChange = ({ change }: { change: Rejected }) => {
  const store = useStore();
  const [failure, setFailure] = useState("");
  const [first] = change.ops;
  const isGone = change.code === "not_found";

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-3xl bg-card p-4 text-sm">
      <WarningIcon className="size-5 shrink-0 text-destructive" weight="fill" />
      <p className="min-w-48 flex-1">
        <span className="font-semibold">
          {first ? describeOp(first) : "A change"}
          {change.ops.length > 1 ? ` and ${change.ops.length - 1} more` : ""} wasn’t saved.
        </span>{" "}
        {failure || describeError(new ApiFailure(0, change.code as ApiFailure["code"]))}
      </p>
      <div className="flex gap-2">
        {isGone ? null : (
          <Button
            onClick={() =>
              reapply(store, change).catch((error: unknown) => setFailure(describeError(error)))
            }
            size="sm"
          >
            Save mine anyway
          </Button>
        )}
        <Button onClick={() => store.rejected.remove(change.key)} size="sm" variant="outline">
          Discard
        </Button>
      </div>
    </li>
  );
};

/** What the person should know about saving: offline, signed out, or a change that was refused. */
export const StatusBanner = () => {
  const { online, pending, signedOut } = useStoreStatus();
  const rejected = useRejected();
  const path = useLocation({ select: (location) => location.pathname });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 *:mt-4 empty:hidden sm:px-6">
      {signedOut ? (
        <div className="flex items-center gap-3 rounded-3xl bg-card p-4 text-sm" role="status">
          <p className="flex-1">
            Your session ended.{" "}
            {pending > 0 ? "Sign in to send what you changed." : "Sign in to see what’s new."}
          </p>
          <Link className={buttonVariants({ size: "sm" })} search={{ redirect: path }} to="/login">
            Sign in
          </Link>
        </div>
      ) : online ? null : (
        <p
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground"
          role="status"
        >
          <CloudSlashIcon className="size-5" />
          {pending > 0
            ? `Offline. ${pending === 1 ? "1 change is" : `${pending} changes are`} saved here and will be sent later.`
            : "Offline. You can keep adding expenses."}
        </p>
      )}
      {rejected.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {rejected.map((change) => (
            <RejectedChange change={change} key={change.key} />
          ))}
        </ul>
      ) : null}
    </div>
  );
};
