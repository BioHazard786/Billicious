import { CloudSlashIcon, SignOutIcon, WarningIcon } from "@phosphor-icons/react";
import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiFailure, describeError } from "@/lib/api";
import type { Op } from "@/lib/ops";
import { reapply } from "@/lib/store/actions";
import { useRejected, useStore, useStoreStatus } from "@/lib/store/hooks";
import type { Rejected } from "@/lib/store/rejected";

const describeOp = (op: Op) => {
  if ("data" in op) return `“${op.data.title}”`;
  if ("text" in op) return `“${op.text}”`;
  if ("name" in op && op.name) return `“${op.name}”`;
  return op.type.endsWith("delete") ? "A deletion" : "A change";
};

const RejectedChange = ({ change }: { change: Rejected }) => {
  const store = useStore();
  const [failure, setFailure] = useState("");
  const [first] = change.ops;
  const isGone = change.code === "not_found";

  return (
    <Alert>
      <WarningIcon className="text-destructive" weight="fill" />
      <AlertTitle>
        {first ? describeOp(first) : "A change"}
        {change.ops.length > 1 ? ` and ${change.ops.length - 1} more` : ""} wasn’t saved.
      </AlertTitle>
      <AlertDescription>
        {failure || describeError(new ApiFailure(0, change.code as ApiFailure["code"]))}
        <div className="mt-3 flex flex-wrap gap-2">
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
      </AlertDescription>
    </Alert>
  );
};

/** What the person should know about saving: offline, signed out, or a change that was refused. */
export const StatusBanner = () => {
  const { broken, online, pending, signedOut } = useStoreStatus();
  const rejected = useRejected();
  const path = useLocation({ select: (location) => location.pathname });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 *:mt-4 empty:hidden has-[+main>[data-poster]]:pb-4 sm:px-6">
      {broken ? (
        <Alert variant="destructive">
          <WarningIcon weight="fill" />
          <AlertTitle>Saving on this device stopped working</AlertTitle>
          <AlertDescription>
            <p>Reload before you add anything else.</p>
            <Button className="mt-3" onClick={() => location.reload()} size="sm" variant="outline">
              Reload
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {signedOut ? (
        <Alert role="status">
          <SignOutIcon />
          <AlertTitle>Your session ended</AlertTitle>
          <AlertDescription>
            <p>
              {pending > 0 ? "Sign in to send what you changed." : "Sign in to see what’s new."}
            </p>
            <Link
              className={buttonVariants({ className: "mt-3 no-underline!", size: "sm" })}
              search={{ redirect: path }}
              to="/login"
            >
              Sign in
            </Link>
          </AlertDescription>
        </Alert>
      ) : online ? null : (
        <Alert role="status">
          <CloudSlashIcon />
          <AlertTitle>Offline</AlertTitle>
          <AlertDescription>
            {pending > 0
              ? `${pending === 1 ? "1 change is" : `${pending} changes are`} saved here and will be sent later.`
              : "You can keep adding expenses."}
          </AlertDescription>
        </Alert>
      )}
      {rejected.map((change) => (
        <RejectedChange change={change} key={change.key} />
      ))}
    </div>
  );
};
