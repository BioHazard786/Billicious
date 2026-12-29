import {
  FingerprintIcon,
  CurrencyInrIcon,
  GoogleLogoIcon,
  MoonIcon,
  SignOutIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { ActionRow, actionRow } from "@/components/action-row";
import { AiSettings } from "@/components/ai-settings";
import { ConfirmButton } from "@/components/confirm-button";
import { NotificationSwitch } from "@/components/notification-switch";
import { OwnPhoto } from "@/components/own-photo";
import { Page, SearchButton } from "@/components/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";
import { useConfig } from "@/lib/config";
import { toggleTheme } from "@/lib/display";
import { countWaiting } from "@/lib/photos";
import { leaveApp } from "@/lib/session";
import { useMe, useStore, useStoreStatus, useSummaries } from "@/lib/store/hooks";
import { describeDevice } from "@/lib/user-agent";

export const Route = createFileRoute("/_app/_tabs/account")({ component: Account });

const Section = ({ children, title }: { children: ReactNode; title: string }) => (
  <section className="mt-9">
    <h2 className="mb-3 text-xl font-semibold tracking-tight">{title}</h2>
    {children}
  </section>
);

const fail = (title: string) => toast.add({ title, type: "error" });

function Account() {
  const store = useStore();
  const { online, pending } = useStoreStatus();
  const { user } = store;
  const me = useMe();
  const usesRupees = useSummaries().some(({ group }) => group.currency === "INR");
  const config = useConfig();
  const [photos, setPhotos] = useState(0);

  useEffect(() => {
    void countWaiting().then(setPhotos);
  }, [pending]);
  const unsent = [
    pending > 0 && (pending === 1 ? "1 change" : `${pending} changes`),
    photos > 0 && (photos === 1 ? "1 photo" : `${photos} photos`),
  ].filter(Boolean);

  return (
    <Page narrow>
      <div className="flex items-start justify-between">
        <OwnPhoto />
        <SearchButton />
      </div>
      <h1 className="mt-5 type-display text-[min(3.25rem,13vw)] break-words md:text-7xl">
        {user.name}
      </h1>
      <p className="mt-3 truncate text-muted-foreground">{user.email}</p>
      {me ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            className={buttonVariants({ variant: "secondary" })}
            search={{ open: "username" }}
            to="."
          >
            {me.username ? `@${me.username}` : "Pick your username"}
          </Link>
          {me.upiId || usesRupees ? (
            <Link
              className={buttonVariants({ className: "max-w-full", variant: "secondary" })}
              search={{ open: "upi" }}
              to="."
            >
              <CurrencyInrIcon data-icon="inline-start" weight="bold" />
              <span className="truncate">{me.upiId ?? "Add your UPI ID"}</span>
            </Link>
          ) : null}
        </div>
      ) : null}

      {online ? <WaysToSignIn hasGoogle={config.google} /> : null}

      {online && config.push ? (
        <Section title="Notifications">
          <NotificationSwitch pushKey={config.push} userId={user.id} />
        </Section>
      ) : null}

      <Section title="Look">
        <div className="-mx-2">
          <Button className={actionRow} onClick={toggleTheme} variant="ghost">
            <ActionRow
              description="This device only."
              icon={MoonIcon}
              title="Switch between light and dark"
            />
          </Button>
        </div>
      </Section>

      <Section title="Reading receipts and sentences">
        <AiSettings />
      </Section>

      <Separator className="mt-12 mb-6" />
      <div>
        <ConfirmButton
          action="Sign out"
          description={
            unsent.length > 0
              ? `Not sent yet, and lost for good: ${unsent.join(" and ")}. Everything saved on this device is removed.`
              : "Everything saved on this device is removed. It comes back when you sign in again."
          }
          disabled={!online}
          onConfirm={() => leaveApp(store)}
          title={unsent.length > 0 ? "Sign out and lose changes?" : "Sign out?"}
          variant="outline"
        >
          <SignOutIcon data-icon="inline-start" weight="bold" />
          Sign out
        </ConfirmButton>
        {online ? null : <p className="mt-3 text-sm text-muted-foreground">Connect to sign out.</p>}
      </div>
    </Page>
  );
}

const WaysToSignIn = ({ hasGoogle }: { hasGoogle: boolean }) => {
  const { data: passkeys, refetch } = authClient.useListPasskeys();
  const [google, setGoogle] = useState<"hidden" | "linked" | "unlinked">("hidden");

  useEffect(() => {
    if (!hasGoogle) return;
    void authClient.listAccounts().then(({ data }) => {
      if (!data) return;
      setGoogle(data.some((account) => account.providerId === "google") ? "linked" : "unlinked");
    });
  }, [hasGoogle]);

  const addPasskey = async () => {
    const { error } = await authClient.passkey.addPasskey({
      name: describeDevice(navigator.userAgent).label,
    });
    if (error) {
      fail(
        "code" in error && error.code === "SESSION_NOT_FRESH"
          ? "For safety, sign out and sign in again before adding a passkey."
          : error.message || "The passkey wasn’t added. Try again.",
      );
      return;
    }
    toast.add({ title: "Passkey added", type: "success" });
    void refetch();
  };

  const linkGoogle = async () => {
    const { error } = await authClient.linkSocial({
      callbackURL: "/account",
      errorCallbackURL: "/account",
      provider: "google",
    });
    if (error) fail(error.message || "Google wasn’t connected. Try again.");
  };

  return (
    <Section title="Ways to sign in">
      {passkeys?.length ? (
        <ul className="mb-1">
          {passkeys.map((passkey) => (
            <li className="flex min-h-18 items-center gap-4" key={passkey.id}>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full border">
                <FingerprintIcon className="size-5.5" />
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">
                {passkey.name || "Passkey"}
              </span>
              <ConfirmButton
                action="Remove"
                aria-label={`Remove ${passkey.name || "passkey"}`}
                description="It stops working here. Delete it from your device or password manager too."
                onConfirm={async () => {
                  const { error } = await authClient.passkey.deletePasskey({ id: passkey.id });
                  if (error) throw new Error(error.message);
                  await refetch();
                }}
                size="icon-sm"
                title="Remove this passkey?"
                variant="ghost"
              >
                <TrashIcon />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-muted-foreground">
          Add a passkey so a forgotten password doesn’t lock you out. We can’t reset passwords.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={addPasskey}>
          <FingerprintIcon data-icon="inline-start" weight="bold" />
          {passkeys?.length ? "Add another passkey" : "Add a passkey"}
        </Button>
        {google === "unlinked" ? (
          <Button onClick={linkGoogle} variant="secondary">
            <GoogleLogoIcon data-icon="inline-start" weight="bold" />
            Connect Google
          </Button>
        ) : null}
      </div>
      {google === "linked" ? (
        <p className="mt-3 text-sm text-muted-foreground">Google is connected.</p>
      ) : null}
    </Section>
  );
};
