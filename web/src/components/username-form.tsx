import { useState } from "react";

import { OverlayBar, useClose } from "@/components/overlay";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { UsernameBox } from "@/components/username-box";
import { authClient } from "@/lib/auth-client";
import { useMe, useStore } from "@/lib/store/hooks";

export const UsernameForm = () => {
  const store = useStore();
  const me = useMe();
  const close = useClose();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const username = String(new FormData(event.currentTarget).get("new-username"));
    setBusy(true);
    setFailure("");
    try {
      const { error } = await authClient.updateUser({ username });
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
      <OverlayBar title="Your username" />
      <form className="px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onSubmit={submit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="new-username">Username</FieldLabel>
            <UsernameBox autoFocus defaultValue={me?.username ?? ""} isInvalid={failure !== ""} />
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
