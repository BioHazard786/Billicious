import { useState, type ReactNode } from "react";

import { OverlayBar, useClose } from "@/components/overlay";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { UsernameBox } from "@/components/username-box";
import { authClient } from "@/lib/auth-client";
import { useMe, useStore } from "@/lib/store/hooks";
import { UPI_PATTERN } from "@/lib/upi";

type Change = Parameters<typeof authClient.updateUser>[0];

/** One thing about yourself, in an overlay. Needs a connection. */
const ProfileForm = ({
  children,
  read,
  title,
}: {
  children: (isInvalid: boolean) => ReactNode;
  read: (form: FormData) => Change;
  title: string;
}) => {
  const store = useStore();
  const close = useClose();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const change = read(new FormData(event.currentTarget));
    setBusy(true);
    setFailure("");
    try {
      const { error } = await authClient.updateUser(change);
      if (error) {
        setFailure(error.message || "That didn’t work. Try again.");
        return;
      }
      await store.pull();
      close();
    } catch {
      setFailure("Couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <OverlayBar title={title} />
      <form className="px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onSubmit={submit}>
        <FieldGroup>
          <Field>
            {children(failure !== "")}
            {failure ? <FieldError>{failure}</FieldError> : null}
          </Field>
          <Button disabled={busy} size="lg" type="submit">
            Save
          </Button>
        </FieldGroup>
      </form>
    </>
  );
};

export const UsernameForm = () => {
  const me = useMe();
  return (
    <ProfileForm
      read={(form) => ({ username: String(form.get("new-username")) })}
      title="Your username"
    >
      {(isInvalid) => (
        <>
          <FieldLabel htmlFor="new-username">Username</FieldLabel>
          <UsernameBox autoFocus defaultValue={me?.username ?? ""} isInvalid={isInvalid} />
        </>
      )}
    </ProfileForm>
  );
};

export const UpiForm = () => {
  const me = useMe();
  return (
    <ProfileForm
      read={(form) => ({ upiId: String(form.get("upi-id")).trim() || null })}
      title="Your UPI ID"
    >
      {(isInvalid) => (
        <>
          <FieldLabel htmlFor="upi-id">UPI ID</FieldLabel>
          <Input
            aria-describedby="upi-id-hint"
            aria-invalid={isInvalid || undefined}
            autoCapitalize="none"
            autoComplete="off"
            autoFocus
            defaultValue={me?.upiId ?? ""}
            id="upi-id"
            // Phones then offer the "@" key.
            inputMode="email"
            name="upi-id"
            pattern={UPI_PATTERN}
            placeholder="name@okaxis"
            spellCheck={false}
            title="A UPI ID, such as name@okaxis"
          />
          <FieldDescription id="upi-id-hint">
            People in your groups see it and can pay you with any UPI app. Leave it empty to remove
            it.
          </FieldDescription>
        </>
      )}
    </ProfileForm>
  );
};
