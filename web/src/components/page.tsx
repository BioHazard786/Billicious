import { ArrowLeftIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { paletteDrawer } from "@/components/command-palette";
import { Button, buttonVariants } from "@/components/ui/button";
import { DrawerTrigger } from "@/components/ui/drawer";
import { syncThemeColor } from "@/lib/display";
import { cn } from "@/lib/utils";

/** For the round buttons at the top of a page. On a poster they are a shade of its color. */
export const roundButton = cn(
  buttonVariants({ size: "icon", variant: "ghost" }),
  "bg-muted in-data-poster:bg-current/10 in-data-poster:hover:bg-current/20 in-data-poster:hover:text-current",
);

/** `narrow` is for forms, which read badly when stretched. */
export const Page = ({ children, narrow }: { children: ReactNode; narrow?: boolean }) => (
  <main
    className={cn("mx-auto w-full px-4 pt-4 sm:px-6 md:pt-6", narrow ? "max-w-xl" : "max-w-5xl")}
  >
    {children}
  </main>
);

/** A page that opens with one flood of color from edge to edge. The rest is a sheet pulled over it. */
export const PosterPage = ({
  children,
  className,
  poster,
}: {
  children: ReactNode;
  /** The colors of the poster. */
  className: string;
  poster: ReactNode;
}) => {
  useEffect(() => {
    syncThemeColor();
    return () => void syncThemeColor();
  }, [className]);

  return (
    <main>
      <div className={cn("[--ring:currentColor]", className)} data-poster>
        {/* The sheet covers the last 2rem. */}
        <div className="relative mx-auto w-full max-w-5xl px-4 pt-4 pb-14 sm:px-6 md:pt-6">
          {poster}
        </div>
      </div>
      <div className="relative -mt-8 rounded-t-[2rem] bg-background">
        <div className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">{children}</div>
      </div>
    </main>
  );
};

/** The top of a form or a page inside a group. It leads back to where it was opened from. */
export const BackBar = ({
  isForm,
  leave,
  title,
}: {
  /** A cross instead of an arrow, because leaving throws away what was typed. */
  isForm?: boolean;
  /** From `useLeave`. */
  leave: () => void;
  title: string;
}) => (
  <div className="flex min-h-10 items-center gap-3 pb-5">
    <Button
      aria-label={isForm ? "Close" : "Back"}
      className="bg-muted"
      onClick={leave}
      size="icon"
      variant="ghost"
    >
      {isForm ? <XIcon weight="bold" /> : <ArrowLeftIcon weight="bold" />}
    </Button>
    <h1 className="min-w-0 truncate text-3xl font-semibold tracking-tight">{title}</h1>
  </div>
);

export const TopBar = ({
  back,
  children,
}: {
  back: Pick<LinkProps, "to">;
  /** Shown on the right. */
  children?: ReactNode;
}) => (
  <div className="flex min-h-10 items-center justify-between gap-3">
    <Link {...back} aria-label="Back" className={roundButton}>
      <ArrowLeftIcon weight="bold" />
    </Link>
    {children}
  </div>
);

export const PageTitle = ({ children, title }: { children?: ReactNode; title: string }) => (
  <div className="flex min-h-10 items-center gap-2 pt-2 pb-3 md:pt-0">
    <h1 className="min-w-0 flex-1 type-display text-[min(3.25rem,13vw)] break-words md:text-7xl">
      {title}
    </h1>
    {children}
    <SearchButton />
  </div>
);

/** On wider screens the sidebar has it. */
export const SearchButton = () => (
  <DrawerTrigger
    aria-label="Search"
    className={cn(roundButton, "md:hidden")}
    handle={paletteDrawer}
  >
    <MagnifyingGlassIcon weight="bold" />
  </DrawerTrigger>
);

/** Names a stretch of a list, with a thin line under it. */
export const ListHeading = ({ children }: { children: ReactNode }) => (
  <h2 className="border-b pb-2 text-sm font-medium text-muted-foreground">{children}</h2>
);
