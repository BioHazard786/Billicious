import {
  ClockCounterClockwiseIcon,
  HouseSimpleIcon,
  PlusIcon,
  UserCircleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import Logo from "@/components/cats/logo";
import { useGroupId } from "@/components/group-context";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { icon: HouseSimpleIcon, label: "Home", to: "/" },
  { icon: UsersIcon, label: "Friends", to: "/friends" },
  { icon: ClockCounterClockwiseIcon, label: "Activity", to: "/activity" },
  { icon: UserCircleIcon, label: "Account", to: "/account" },
] as const;

/** Inside a group it adds there. Anywhere else it asks which group first. */
const AddLink = ({ children, className }: { children: ReactNode; className: string }) => {
  const groupId = useGroupId();
  return groupId ? (
    <Link
      aria-label="Add expense"
      className={className}
      params={{ groupId }}
      to="/groups/$groupId/add"
    >
      {children}
    </Link>
  ) : (
    <Link aria-label="Add expense" className={className} to="/add">
      {children}
    </Link>
  );
};

/** A floating bar on phones, a sidebar on wider screens. */
export const AppShell = ({ children }: { children: ReactNode }) => (
  <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
    <div className="hidden md:block">
      <div className="sticky top-0 flex h-dvh flex-col gap-8 p-6">
        <Logo className="h-11 self-start text-forest dark:text-lime" />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {TABS.map(({ icon: Icon, label, to }) => (
            <Link
              activeOptions={{ exact: true }}
              activeProps={{ className: "bg-muted font-semibold text-foreground" }}
              className="flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              inactiveProps={{ className: "text-muted-foreground" }}
              key={to}
              to={to}
            >
              {({ isActive }) => (
                <>
                  <Icon className="size-5" weight={isActive ? "fill" : "regular"} />
                  {label}
                </>
              )}
            </Link>
          ))}
        </nav>
        <AddLink className={buttonVariants({ size: "lg" })}>
          <PlusIcon weight="bold" />
          Add expense
        </AddLink>
      </div>
    </div>

    <div className="min-w-0 pb-32 md:pb-12">{children}</div>

    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
      <nav
        aria-label="Main"
        className="grid flex-1 grid-cols-4 rounded-full border bg-background/85 p-1 shadow-lg shadow-black/10 backdrop-blur-xl"
      >
        {TABS.map(({ icon: Icon, label, to }) => (
          <Link
            activeOptions={{ exact: true }}
            activeProps={{ className: "bg-accent font-semibold text-foreground" }}
            className="flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
            inactiveProps={{ className: "text-muted-foreground" }}
            key={to}
            to={to}
          >
            {({ isActive }) => (
              <>
                <Icon className="size-5.5" weight={isActive ? "fill" : "regular"} />
                {label}
              </>
            )}
          </Link>
        ))}
      </nav>
      <AddLink
        className={cn(buttonVariants({ size: "icon-lg" }), "size-15 shadow-lg shadow-black/10")}
      >
        <PlusIcon weight="bold" />
      </AddLink>
    </div>
  </div>
);
