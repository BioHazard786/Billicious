import { EyeIcon, EyeSlashIcon, FingerprintIcon, GoogleLogoIcon } from "@phosphor-icons/react";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import Logo from "@/components/cats/logo";
import Split from "@/components/cats/split";
import { LastUsed } from "@/components/last-used";
import { ReceiptWithCat } from "@/components/receipt";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { UsernameBox } from "@/components/username-box";
import { authClient } from "@/lib/auth-client";
import { useConfig } from "@/lib/config";
import { renewPush } from "@/lib/push";
import { safePath } from "@/lib/safe-path";
import { forgetUser, rememberUser } from "@/lib/session";
import { useLastMethod } from "@/lib/sign-in-method";

export const Route = createFileRoute("/login")({
  component: Login,
  validateSearch: z.object({
    error: z.string().optional().catch(undefined),
    redirect: z.string().optional().catch(undefined),
  }),
});

/** An app sent them here to sign in first. Better Auth then goes on to the app's request by itself. */
const isForApp = () => {
  const search = new URLSearchParams(location.search);
  return search.has("client_id") && search.has("sig");
};

type Result = { error: { message?: string } | null };

const GOOGLE_ERRORS: Record<string, string> = {
  account_not_linked:
    "That email already has a password account. Sign in with the password, then connect Google under Account.",
};

function Login() {
  const search = Route.useSearch();
  const target = safePath(search.redirect);
  const { data: session } = authClient.useSession();
  const [isNew, setIsNew] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const { google } = useConfig();
  const lastMethod = useLastMethod();
  const last = isNew ? null : lastMethod;
  const [failure, setFailure] = useState(
    search.error ? (GOOGLE_ERRORS[search.error] ?? "Google sign-in didn’t finish. Try again.") : "",
  );

  // A full load, because the target may be a server address or need fresh data.
  useEffect(() => {
    if (!session || isForApp()) return;
    rememberUser(session.user);
    renewPush();
    location.replace(target);
  }, [session, target]);

  const run = async (action: () => Promise<Result>) => {
    setBusy(true);
    setFailure("");
    try {
      const { error } = await action();
      if (error) setFailure(error.message || "That didn’t work. Try again.");
      // Someone else may have been signed in here before, and this page is about to go away.
      else if (isForApp()) {
        forgetUser();
        renewPush();
      }
    } catch {
      setFailure("Couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    void run(() =>
      isNew
        ? authClient.signUp.email({
            email,
            name: String(data.get("name")).trim(),
            password,
            username: String(data.get("new-username")),
          })
        : authClient.signIn.email({ email, password }),
    );
  };

  const buttons = {
    google: google ? (
      <Button
        className={last === "google" ? "relative mt-10" : undefined}
        disabled={busy}
        key="google"
        onClick={() =>
          run(() =>
            authClient.signIn.social({
              callbackURL: target,
              errorCallbackURL: "/login",
              provider: "google",
            }),
          )
        }
        size="lg"
        variant={last === "google" ? "default" : "secondary"}
      >
        {last === "google" ? <LastUsed /> : null}
        <GoogleLogoIcon data-icon="inline-start" weight="bold" />
        Continue with Google
      </Button>
    ) : null,
    passkey: isNew ? null : (
      <Button
        className={last === "passkey" ? "relative mt-10" : undefined}
        disabled={busy}
        key="passkey"
        onClick={() => run(() => authClient.signIn.passkey({ autoFill: false }))}
        size="lg"
        variant={last === "passkey" ? "default" : "secondary"}
      >
        {last === "passkey" ? <LastUsed /> : null}
        <FingerprintIcon data-icon="inline-start" weight="bold" />
        Use a passkey
      </Button>
    ),
  };
  const first = last === "google" || last === "passkey" ? buttons[last] : null;
  const others = Object.values(buttons).filter((button) => button && button !== first);

  return (
    <div className="min-h-dvh overflow-hidden bg-lime text-forest">
      <div className="mx-auto grid min-h-dvh max-w-6xl content-start gap-x-16 px-4 pt-6 pb-10 sm:px-10 lg:grid-cols-[1fr_28rem] lg:content-center lg:items-center">
        <div className="px-2 lg:self-center">
          <Logo className="h-9 sm:h-11" />
          <p className="mt-8 type-display text-[clamp(3rem,15vw,5.5rem)] lg:mt-12 lg:text-[clamp(5rem,9vw,8rem)]">
            Split it. Stay friends.
          </p>
        </div>
        <main className="flex justify-center pt-36 sm:pt-48">
          <ReceiptWithCat cat={Split}>
            <div className="flex flex-col gap-6">
              <h1 className="text-3xl font-semibold tracking-tight">
                {isNew ? "Create your account" : "Sign in"}
              </h1>
              {failure ? (
                <Alert variant="destructive">
                  <AlertTitle>{failure}</AlertTitle>
                </Alert>
              ) : null}

              <form onSubmit={submit}>
                <FieldGroup>
                  {first ? (
                    <>
                      {first}
                      <FieldSeparator>or</FieldSeparator>
                    </>
                  ) : null}
                  {isNew ? (
                    <Field>
                      <FieldLabel htmlFor="name">Your name</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          autoComplete="name"
                          className="px-4"
                          id="name"
                          maxLength={60}
                          name="name"
                          pattern=".*\S.*"
                          required
                        />
                      </InputGroup>
                    </Field>
                  ) : null}
                  {isNew ? (
                    <Field>
                      <FieldLabel htmlFor="new-username">Username</FieldLabel>
                      <UsernameBox />
                    </Field>
                  ) : null}
                  <Field>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        autoComplete="username"
                        className="px-4"
                        id="email"
                        name="email"
                        required
                        type="email"
                      />
                    </InputGroup>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="password">Password</FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        aria-describedby={isNew ? "password-hint" : undefined}
                        autoCapitalize="none"
                        autoComplete={isNew ? "new-password" : "current-password"}
                        className="px-4"
                        id="password"
                        maxLength={128}
                        minLength={isNew ? 10 : undefined}
                        name="password"
                        required
                        spellCheck={false}
                        type={show && !busy ? "text" : "password"}
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          aria-label={show ? "Hide password" : "Show password"}
                          onClick={() => setShow(!show)}
                          size="icon-sm"
                        >
                          {show ? <EyeSlashIcon /> : <EyeIcon />}
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                    {isNew ? (
                      <FieldDescription id="password-hint">
                        At least 10 characters. We can’t reset a forgotten password, so add a
                        passkey
                        {google ? " or connect Google" : ""} after signing up.
                      </FieldDescription>
                    ) : null}
                  </Field>
                  <Button
                    className={last === "email" ? "relative mt-10" : undefined}
                    disabled={busy}
                    size="lg"
                    type="submit"
                    variant={first ? "secondary" : "default"}
                  >
                    {last === "email" ? <LastUsed /> : null}
                    {busy ? <Spinner data-icon="inline-start" /> : null}
                    {isNew ? "Create account" : "Sign in"}
                  </Button>

                  {others.length > 0 ? <FieldSeparator>or</FieldSeparator> : null}
                  {others}
                </FieldGroup>
              </form>

              <p className="text-center text-sm text-muted-foreground">
                {isNew ? "Already have an account?" : "New here?"}{" "}
                <Button
                  className="h-auto p-0"
                  onClick={() => {
                    setIsNew(!isNew);
                    setFailure("");
                  }}
                  variant="link"
                >
                  {isNew ? "Sign in" : "Create an account"}
                </Button>
              </p>
            </div>
          </ReceiptWithCat>
        </main>
      </div>
    </div>
  );
}
