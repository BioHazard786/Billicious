import { useEffect, useState } from "react";

import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { readPushState, turnOffPush, turnOnPush, type PushState } from "@/lib/push";

const HINTS: Record<PushState, string> = {
  denied: "Your browser blocks them. Allow notifications for this site in its settings first.",
  home_screen:
    "Add Billicious to your home screen first: tap Share, then “Add to Home Screen”, and open it from there.",
  off: "Bills and payments you’re part of, invites and reminders. This device only.",
  on: "Bills and payments you’re part of, invites and reminders. This device only.",
  unsupported: "This browser can’t show them.",
};

export const NotificationSwitch = ({ pushKey, userId }: { pushKey: string; userId: string }) => {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void readPushState(userId).then(setState);
  }, [userId]);

  const change = async (on: boolean) => {
    setBusy(true);
    try {
      await (on ? turnOnPush(userId, pushKey) : turnOffPush());
    } catch (error) {
      toast.add({ title: describeError(error), type: "error" });
    }
    setState(await readPushState(userId));
    setBusy(false);
  };

  if (!state) return null;
  return (
    <Field className="rounded-3xl bg-card p-4" orientation="horizontal">
      <FieldContent>
        <FieldLabel className="text-base font-semibold" htmlFor="push">
          Tell me when something happens
        </FieldLabel>
        <FieldDescription id="push-hint">{HINTS[state]}</FieldDescription>
      </FieldContent>
      <Switch
        aria-describedby="push-hint"
        checked={state === "on"}
        disabled={busy || (state !== "on" && state !== "off")}
        id="push"
        onCheckedChange={change}
      />
    </Field>
  );
};
