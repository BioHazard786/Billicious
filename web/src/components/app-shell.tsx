import {
  ClockCounterClockwiseIcon,
  HouseSimpleIcon,
  PlusIcon,
  UserCircleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

import Logo from "@/components/cats/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { icon: HouseSimpleIcon, id: "home", label: "Home" },
  { icon: UsersIcon, id: "friends", label: "Friends" },
  { icon: ClockCounterClockwiseIcon, id: "activity", label: "Activity" },
  { icon: UserCircleIcon, id: "account", label: "Account" },
] as const;

export type Tab = (typeof TABS)[number]["id"];

/** A floating bar on phones, a sidebar on wider screens. */
export const AppShell = ({
  active,
  children,
  onAdd,
  onSelect,
}: {
  active: Tab;
  children: ReactNode;
  onAdd: () => void;
  onSelect: (tab: Tab) => void;
}) => (
  <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
    <div className="hidden md:block">
      <div className="sticky top-0 flex h-dvh flex-col gap-8 p-6">
        <Logo className="h-11 self-start text-forest dark:text-lime" />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {TABS.map(({ icon: Icon, id, label }) => (
            <button
              aria-current={active === id ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                active === id && "bg-muted font-semibold text-foreground",
              )}
              key={id}
              onClick={() => onSelect(id)}
              type="button"
            >
              <Icon className="size-5" weight={active === id ? "fill" : "regular"} />
              {label}
            </button>
          ))}
        </nav>
        <Button onClick={onAdd} size="lg">
          <PlusIcon weight="bold" />
          Add expense
        </Button>
      </div>
    </div>

    <div className="min-w-0 pb-32 md:pb-12">{children}</div>

    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
      <nav
        aria-label="Main"
        className="grid flex-1 grid-cols-4 rounded-full border bg-background/85 p-1 shadow-lg shadow-black/10 backdrop-blur-xl"
      >
        {TABS.map(({ icon: Icon, id, label }) => (
          <button
            aria-current={active === id ? "page" : undefined}
            className={cn(
              "flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active === id && "bg-accent font-semibold text-foreground",
            )}
            key={id}
            onClick={() => onSelect(id)}
            type="button"
          >
            <Icon className="size-5.5" weight={active === id ? "fill" : "regular"} />
            {label}
          </button>
        ))}
      </nav>
      <Button
        aria-label="Add expense"
        className="size-15 shadow-lg shadow-black/10"
        onClick={onAdd}
        size="icon-lg"
      >
        <PlusIcon weight="bold" />
      </Button>
    </div>
  </div>
);
