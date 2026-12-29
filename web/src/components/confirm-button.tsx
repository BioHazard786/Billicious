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
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { useIsMobile } from "@/hooks/use-mobile";
import { describeError } from "@/lib/api";

/** Asks first, in a drawer on phones, then stays open with the reason if it fails. */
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
  const isMobile = useIsMobile();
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

  const problem = failure ? (
    <Alert variant="destructive">
      <AlertTitle>{failure}</AlertTitle>
    </Alert>
  ) : null;
  const yes = (
    <Button
      disabled={busy}
      onClick={confirm}
      size={isMobile ? "lg" : "default"}
      variant="destructive"
    >
      {busy ? <Spinner data-icon="inline-start" /> : null}
      {action}
    </Button>
  );

  if (isMobile) {
    return (
      <Drawer onOpenChange={setOpen} open={open} showSwipeHandle>
        <DrawerTrigger render={<Button {...button} />} />
        <DrawerContent role="alertdialog">
          <HotkeysProvider exclusive scope={scope}>
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            <div className="p-4">{problem}</div>
            <DrawerFooter>
              {yes}
              <DrawerClose disabled={busy} render={<Button size="lg" variant="ghost" />}>
                Cancel
              </DrawerClose>
            </DrawerFooter>
          </HotkeysProvider>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogTrigger render={<Button {...button} />} />
      <AlertDialogContent>
        <HotkeysProvider exclusive scope={scope}>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {problem}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            {yes}
          </AlertDialogFooter>
        </HotkeysProvider>
      </AlertDialogContent>
    </AlertDialog>
  );
};
