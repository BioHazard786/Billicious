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
  title?: string;
}) => (
  <div className="flex min-h-10 items-center gap-3">
    <Link
      {...back}
      aria-label={close ? "Close" : "Back"}
      className={cn(buttonVariants({ size: "icon", variant: "ghost" }), "bg-muted")}
    >
      {close ? <XIcon weight="bold" /> : <ArrowLeftIcon weight="bold" />}
    </Link>
    {title ? (
      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight">{title}</h1>
    ) : (
      <span className="flex-1" />
    )}
    {children}
  </div>
);

export const PageTitle = ({ children, title }: { children?: ReactNode; title: string }) => (
  <div className="flex min-h-10 items-center gap-2">
    <h1 className="flex-1 text-2xl font-semibold tracking-tight">{title}</h1>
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
