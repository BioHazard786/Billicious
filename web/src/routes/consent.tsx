import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import type { ConsentAsked } from "@/api/apps";
import Peeking from "@/components/cats/peeking";
import { ReceiptWithCat } from "@/components/receipt";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiFailure, api, describeError } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/consent")({ component: Consent });

const EXPIRED = "This request has expired. Go back to the app and connect again.";

/** Someone's AI assistant wants in. Better Auth sends people here with a signed address. */
function Consent() {
  const { data: session } = authClient.useSession();
  const [asking, setAsking] = useState<ConsentAsked>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ConsentAsked>("POST", "consent", { query: location.search }).then(
      setAsking,
      (error: unknown) =>
        setFailure(
          error instanceof ApiFailure && error.status < 500 ? EXPIRED : describeError(error),
        ),
    );
  }, []);

  const answer = async (accept: boolean) => {
    setBusy(true);
    setFailure("");
    try {
      // When it works, the browser goes back to the app by itself.
      const { error } = await authClient.oauth2.consent({ accept });
      if (!error) return;
      setFailure(error.message || EXPIRED);
    } catch (error) {
      setFailure(describeError(error));
    }
    setBusy(false);
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-lime px-4 pt-40 pb-10 sm:pt-52">
      <ReceiptWithCat cat={Peeking}>
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-muted-foreground">Connect an app</p>
            <h1 className="mt-2 type-display text-4xl wrap-anywhere sm:text-5xl">
              {asking ? (asking.name ?? "Unnamed app") : "One moment"}
            </h1>
          </div>
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{failure}</AlertTitle>
            </Alert>
          ) : null}
          {asking ? (
            <>
              <div className="flex flex-col gap-3">
                <p>
                  It will see all your groups, with the names of everyone in them, their expenses,
                  comments and balances.
                </p>
                <p>
                  It can add expenses, payments and comments, and send reminders, all in your name.
                  It can’t change or delete anything.
                </p>
                <p className="wrap-anywhere">
                  Access goes to <strong>{asking.sendsTo}</strong>. Allow it only if you started
                  this yourself and know that address.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button disabled={busy} onClick={() => answer(true)} size="lg">
                  Allow
                </Button>
                <Button disabled={busy} onClick={() => answer(false)} size="lg" variant="secondary">
                  Don’t allow
                </Button>
              </div>
              {session ? (
                <p className="text-center text-sm wrap-anywhere text-muted-foreground">
                  Signed in as {session.user.email}. You can disconnect it under Account.
                </p>
              ) : null}
            </>
          ) : failure ? null : (
            <Loader />
          )}
        </div>
      </ReceiptWithCat>
    </main>
  );
}
