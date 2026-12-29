import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { useId, useState } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { describeError } from "@/lib/api";

/** Asks first, then stays open with the reason if it fails. */
export const ConfirmButton = ({
  action,
  description,
  onConfirm,
  title,
  ...button
}: React.ComponentProps<typeof Button> & {
  /** What the confirming button says. */
  action: string;
  description: string;
  onConfirm: () => Promise<unknown>;
  title: string;
}) => {
  // Keeps single-key shortcuts of the page from working behind the question.
  const scope = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const confirm = async () => {
    setBusy(true);
    setFailure("");
    try {
      await onConfirm();
      setOpen(false);
    } catch (error) {
      setFailure(describeError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogTrigger render={<Button {...button} />} />
      <AlertDialogContent>
        <HotkeysProvider exclusive scope={scope}>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{failure}</AlertTitle>
            </Alert>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button disabled={busy} onClick={confirm} variant="destructive">
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {action}
            </Button>
          </AlertDialogFooter>
        </HotkeysProvider>
      </AlertDialogContent>
    </AlertDialog>
  );
};
