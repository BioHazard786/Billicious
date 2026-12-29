import { FingerprintIcon, MoonIcon, SignOutIcon } from "@phosphor-icons/react";
import { Navigate, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import NoContent from "@/components/cats/no-content";
import { EntityAvatar } from "@/components/entity-avatar";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";
import { toggleTheme } from "@/lib/display";
import { describeDevice } from "@/lib/user-agent";

export const Route = createFileRoute("/")({ component: Home });

// shortcut: account controls only, until groups have a database; then this becomes the home screen.
function Home() {
  const { data: session, error, isPending } = authClient.useSession();
  const { data: passkeys, refetch } = authClient.useListPasskeys();
  const [failure, setFailure] = useState("");

  if (isPending) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <Spinner className="size-6" />
      </main>
    );
  }
  if (!session && !error) return <Navigate to="/login" />;

  const addPasskey = async () => {
    setFailure("");
    const { error: refused } = await authClient.passkey.addPasskey({
      name: describeDevice(navigator.userAgent).label,
    });
    if (refused) {
      setFailure(
        "code" in refused && refused.code === "SESSION_NOT_FRESH"
          ? "For safety, sign out and sign in again before adding a passkey."
          : refused.message || "The passkey wasn’t added. Try again.",
      );
    } else {
      void refetch();
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-10">
      <NoContent className="h-40 self-center text-forest dark:text-lime" />
      <h1 className="text-center type-display text-5xl">No groups yet</h1>
      {session ? (
        <div className="flex items-center gap-3 rounded-3xl bg-card p-4">
          <EntityAvatar className="size-11" id={session.user.id} image={session.user.image} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{session.user.name}</p>
            <p className="truncate text-sm text-muted-foreground">{session.user.email}</p>
          </div>
        </div>
      ) : null}
      {failure || error ? (
        <Alert variant="destructive">
          <AlertTitle>{failure || "Couldn’t reach the server. Check your connection."}</AlertTitle>
        </Alert>
      ) : null}
      <Button onClick={addPasskey} size="lg">
        <FingerprintIcon weight="bold" />
        {passkeys?.length ? "Add another passkey" : "Add a passkey"}
      </Button>
      <Button onClick={toggleTheme} size="lg" variant="secondary">
        <MoonIcon weight="bold" />
        Switch theme
      </Button>
      <Button onClick={() => authClient.signOut()} size="lg" variant="ghost">
        <SignOutIcon weight="bold" />
        Sign out
      </Button>
    </main>
  );
}
