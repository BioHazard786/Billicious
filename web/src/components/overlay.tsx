import { ArrowLeftIcon, XIcon } from "@phosphor-icons/react";
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import {
  Link,
  useCanGoBack,
  useRouter,
  type LinkProps,
  type NavigateOptions,
} from "@tanstack/react-router";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import { roundButton } from "@/components/page";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { Sheet, SheetContent } from "@/components/ui/sheet";

const CloseContext = createContext<() => void>(() => {});

/** Closes the overlay this is in, back to the page it was opened from. */
export const useClose = () => useContext(CloseContext);

/** Goes back to where this was opened from, or to `parent` when it was opened by its address. */
export const useLeave = (parent: NavigateOptions) => {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return () => {
    if (canGoBack) router.history.back();
    else void router.navigate({ ...parent, replace: true });
  };
};

/** What people do by accident, so it must not throw away what they typed. */
const EASY_TO_DO = new Set(["escape-key", "outside-press", "swipe"]);

/**
 * Lies over the page. On phones it is a drawer. Wider screens get a sheet at the side, or a dialog
 * for something small. It is open for as long as it is rendered.
 */
export const OverlayFrame = ({
  children,
  isSmall,
  onClosed,
}: {
  children: ReactNode;
  isSmall?: boolean;
  /** Called once it has slid away. */
  onClosed: () => void;
}) => {
  // Keeps single-key shortcuts of the page from working behind it.
  const scope = useId();
  // Read once: turning a phone on its side must not empty a half-filled form.
  const [isPhone] = useState(() => matchMedia("(max-width: 767px)").matches);
  const [open, setOpen] = useState(false);
  const hasTyped = useRef(false);

  // It starts closed, so that it slides in.
  useEffect(() => setOpen(true), []);

  const root = {
    onOpenChange: (next: boolean, details: { cancel: () => void; reason: string }) => {
      if (hasTyped.current && EASY_TO_DO.has(details.reason)) details.cancel();
      else setOpen(next);
    },
    onOpenChangeComplete: (isOpen: boolean) => {
      if (!isOpen) onClosed();
    },
    open,
  };
  const content = (
    <HotkeysProvider exclusive scope={scope}>
      <CloseContext value={() => setOpen(false)}>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain text-base"
          onInput={({ target }) => {
            if (target instanceof Element && target.closest("form:not([data-quick])"))
              hasTyped.current = true;
          }}
        >
          {children}
        </div>
      </CloseContext>
    </HotkeysProvider>
  );

  if (isPhone) {
    return (
      <Drawer {...root} showSwipeHandle>
        <DrawerPrimitive.VirtualKeyboardProvider>
          <DrawerContent className="has-data-lime:bg-lime data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-2.5rem)]">
            {content}
          </DrawerContent>
        </DrawerPrimitive.VirtualKeyboardProvider>
      </Drawer>
    );
  }
  if (isSmall) {
    return (
      <Dialog {...root}>
        <DialogContent
          className="flex max-h-[calc(100dvh-4rem)] flex-col gap-0 overflow-clip rounded-[2rem] bg-background p-0 sm:max-w-md"
          showCloseButton={false}
        >
          {content}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet {...root}>
      <SheetContent
        className="gap-0 overflow-clip rounded-[2rem] bg-background outline-none data-[side=right]:inset-y-3 data-[side=right]:right-3 data-[side=right]:h-auto data-[side=right]:w-[calc(100%-1.5rem)] data-[side=right]:border-l-0 data-[side=right]:sm:max-w-lg"
        showCloseButton={false}
      >
        {content}
      </SheetContent>
    </Sheet>
  );
};

/**
 * A screen with an address of its own that lies over the page it was opened from. It takes one step
 * in the history, so links from one to the next need `replace`.
 */
export const Overlay = ({
  parent,
  ...frame
}: Omit<React.ComponentProps<typeof OverlayFrame>, "onClosed"> & {
  /** Where closing leads when it was opened by its address. */
  parent: NavigateOptions;
}) => <OverlayFrame {...frame} onClosed={useLeave(parent)} />;

/** The top of an overlay. It stays in view while the rest scrolls. */
export const OverlayBar = ({
  back,
  children,
  onBack,
  title,
}: {
  /** The overlay this one was opened from. */
  back?: Pick<LinkProps, "params" | "search" | "to">;
  /** Shown next to the cross. */
  children?: ReactNode;
  /** Goes back a step inside this overlay. */
  onBack?: () => void;
  title: string;
}) => (
  <div className="sticky top-0 z-20 flex items-center gap-2 bg-background px-5 pt-4 pb-3">
    {back ? (
      <Link {...back} aria-label="Back" className={roundButton} replace>
        <ArrowLeftIcon weight="bold" />
      </Link>
    ) : null}
    {onBack ? (
      <button aria-label="Back" className={roundButton} onClick={onBack} type="button">
        <ArrowLeftIcon weight="bold" />
      </button>
    ) : null}
    <DialogTitle className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight">
      {title}
    </DialogTitle>
    {children}
    <DialogClose aria-label="Close" className={roundButton}>
      <XIcon weight="bold" />
    </DialogClose>
  </div>
);
