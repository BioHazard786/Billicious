import { EyeIcon, EyeSlashIcon, FingerprintIcon, GoogleLogoIcon } from "@phosphor-icons/react";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import Logo from "@/components/cats/logo";
import Split from "@/components/cats/split";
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
import { authClient } from "@/lib/auth-client";
import { safePath } from "@/lib/safe-path";
import { rememberUser } from "@/lib/session";

export const Route = createFileRoute("/login")({
  component: Login,
  validateSearch: z.object({
    error: z.string().optional().catch(undefined),
    redirect: z.string().optional().catch(undefined),
  }),
});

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
  const [google, setGoogle] = useState(false);
  const [failure, setFailure] = useState(
    search.error ? (GOOGLE_ERRORS[search.error] ?? "Google sign-in didn’t finish. Try again.") : "",
  );

  useEffect(() => {
    fetch("/api/v1/config")
      .then((response) => response.json<{ google: boolean }>())
      .then((config) => setGoogle(config.google))
      // Without an answer the other ways to sign in still work.
      .catch(() => {});
  }, []);

  // A full load, because the target may be a server address or need fresh data.
  useEffect(() => {
    if (!session) return;
    rememberUser(session.user);
    location.replace(target);
  }, [session, target]);

  const run = async (action: () => Promise<Result>) => {
    setBusy(true);
    setFailure("");
    try {
      const { error } = await action();
      if (error) setFailure(error.message || "That didn’t work. Try again.");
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
        ? authClient.signUp.email({ email, name: String(data.get("name")).trim(), password })
        : authClient.signIn.email({ email, password }),
    );
  };

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="relative flex min-h-64 flex-col justify-between overflow-hidden rounded-b-[2rem] bg-lime p-6 text-forest sm:p-10 lg:min-h-dvh lg:rounded-none">
        <Logo className="h-9 self-start sm:h-11" />
        <p className="relative z-10 max-w-[55%] type-display text-[clamp(2.25rem,10vw,6rem)] lg:mb-auto lg:max-w-full lg:pt-16 lg:text-[clamp(4rem,8vw,8rem)]">
          Split it. Stay friends.
        </p>
        <Split className="absolute right-3 bottom-0 h-38 sm:right-10 sm:h-56 lg:h-[42vh]" />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 px-6 py-10">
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
                  At least 10 characters. We can’t reset a forgotten password, so add a passkey
                  {google ? " or connect Google" : ""} after signing up.
                </FieldDescription>
              ) : null}
            </Field>
            <Button disabled={busy} size="lg" type="submit">
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {isNew ? "Create account" : "Sign in"}
            </Button>

            {google || !isNew ? <FieldSeparator>or</FieldSeparator> : null}
            {google ? (
              <Button
                disabled={busy}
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
                variant="secondary"
              >
                <GoogleLogoIcon data-icon="inline-start" weight="bold" />
                Continue with Google
              </Button>
            ) : null}
            {isNew ? null : (
              <Button
                disabled={busy}
                onClick={() => run(() => authClient.signIn.passkey({ autoFill: false }))}
                size="lg"
                variant="secondary"
              >
                <FingerprintIcon data-icon="inline-start" weight="bold" />
                Use a passkey
              </Button>
            )}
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
      </main>
    </div>
  );
}
