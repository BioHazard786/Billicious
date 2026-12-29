import { ArrowLeftIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { paletteDrawer } from "@/components/command-palette";
import { Button, buttonVariants } from "@/components/ui/button";
import { DrawerTrigger } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

/** `narrow` is for forms, which read badly when stretched. */
export const Page = ({ children, narrow }: { children: ReactNode; narrow?: boolean }) => (
  <main
    className={cn("mx-auto w-full px-4 pt-4 sm:px-6 md:pt-6", narrow ? "max-w-xl" : "max-w-5xl")}
  >
    {children}
  </main>
);

export const TopBar = ({
  back,
  children,
  close,
  title,
}: {
  back: Pick<LinkProps, "params" | "search" | "to">;
  /** Shown on the right. */
  children?: ReactNode;
  /** A cross instead of an arrow, for a form that is being abandoned. */
  close?: boolean;
  /** Large under the bar, or small inside it for a form with a cross. */
  title?: string;
}) => (
  <>
    <div className="grid min-h-10 grid-cols-[1fr_auto_1fr] items-center gap-3">
      <Link
        {...back}
        aria-label={close ? "Close" : "Back"}
        className={cn(buttonVariants({ size: "icon", variant: "ghost" }), "bg-muted")}
      >
        {close ? <XIcon weight="bold" /> : <ArrowLeftIcon weight="bold" />}
      </Link>
      {close && title ? (
        <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
      ) : (
        <span />
      )}
      <div className="flex items-center justify-end gap-2">{children}</div>
    </div>
    {title && !close ? (
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">{title}</h1>
    ) : null}
  </>
);

export const PageTitle = ({ children, title }: { children?: ReactNode; title: string }) => (
  <div className="flex min-h-10 items-center gap-2">
    <h1 className="flex-1 text-3xl font-semibold tracking-tight">{title}</h1>
    {children}
    {/* On wider screens the sidebar has it. */}
    <DrawerTrigger
      aria-label="Search"
      className="bg-muted md:hidden"
      handle={paletteDrawer}
      render={<Button size="icon" variant="ghost" />}
    >
      <MagnifyingGlassIcon weight="bold" />
    </DrawerTrigger>
  </div>
);

/** Names a stretch of a list, with a thin line under it. */
export const ListHeading = ({ children }: { children: ReactNode }) => (
  <h2 className="border-b pb-2 text-sm font-medium text-muted-foreground">{children}</h2>
);
