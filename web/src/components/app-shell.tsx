import {
  ClockCounterClockwiseIcon,
  HouseSimpleIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  UserCircleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Link, linkOptions, useLocation, useNavigate } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

import Logo from "@/components/cats/logo";
import { CommandPalette, palette } from "@/components/command-palette";
import { useGroupId } from "@/components/group-context";
import { GroupPicker } from "@/components/group-picker";
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import { buttonVariants } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Sidebar,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { useSummaries } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

const TABS = [
  { icon: HouseSimpleIcon, label: "Home", to: "/" },
  { icon: UsersIcon, label: "Friends", to: "/friends" },
  { icon: ClockCounterClockwiseIcon, label: "Activity", to: "/activity" },
  { icon: UserCircleIcon, label: "Account", to: "/account" },
] as const;

/** Inside a group it adds there. Anywhere else it asks which group first. */
const useAddLink = () => {
  const groupId = useGroupId();
  return groupId
    ? linkOptions({ params: { groupId }, to: "/groups/$groupId/add" })
    : linkOptions({ to: "/add" });
};

const AppSidebar = () => {
  const path = useLocation({ select: (location) => location.pathname });
  return (
    <Sidebar className="sticky top-0 hidden h-svh gap-8 p-6 md:flex" collapsible="none">
      <Logo className="h-11 shrink-0 self-start text-forest dark:text-lime" />
      <nav aria-label="Main">
        <SidebarMenu className="gap-1">
          {TABS.map(({ icon: Icon, label, to }) => (
            <SidebarMenuItem key={to}>
              <SidebarMenuButton
                isActive={path === to}
                render={<Link activeOptions={{ exact: true }} to={to} />}
              >
                <Icon weight={path === to ? "fill" : "regular"} />
                {label}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <SidebarMenuItem>
            <SidebarMenuButton
              aria-keyshortcuts="Control+K Meta+K"
              render={<DialogTrigger handle={palette} />}
            >
              <MagnifyingGlassIcon />
              Search
              <Shortcut className="ml-auto" name="search" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </nav>
      <Link
        {...useAddLink()}
        aria-keyshortcuts={SHORTCUTS.add}
        className={buttonVariants({ size: "lg" })}
      >
        <PlusIcon data-icon="inline-start" weight="bold" />
        Add expense
        <Shortcut className="bg-forest/10 text-current" name="add" />
      </Link>
    </Sidebar>
  );
};

/** Asks which group in a drawer, unless there is only one answer. */
const AddButton = () => {
  const add = useAddLink();
  const groupId = useGroupId();
  const { length } = useSummaries();
  const className = cn(buttonVariants({ size: "icon-lg" }), "size-15 shadow-lg shadow-black/10");
  const icon = <PlusIcon weight="bold" />;
  if (groupId || length < 2) {
    return (
      <Link {...add} aria-label="Add expense" className={className}>
        {icon}
      </Link>
    );
  }
  return (
    <Drawer showSwipeHandle>
      <DrawerTrigger aria-label="Add expense" className={className}>
        {icon}
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Who’s it with?</DrawerTitle>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <GroupPicker />
        </div>
      </DrawerContent>
    </Drawer>
  );
};

const BottomBar = () => (
  <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 bg-linear-to-t from-background from-40% px-4 pt-8 *:pointer-events-auto pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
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
    <AddButton />
  </div>
);

/** A floating bar on phones, a sidebar on wider screens. */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const groupId = useGroupId();
  const add = useAddLink();
  useHotkey(SHORTCUTS.add, () => void navigate(add), { meta: { name: "Add expense" } });
  useHotkey(
    SHORTCUTS.settle,
    () => {
      if (groupId) void navigate({ params: { groupId }, to: "/groups/$groupId/settle" });
    },
    { enabled: groupId !== undefined, meta: { name: "Settle up" } },
  );

  return (
    <SidebarProvider style={{ "--sidebar-width": "15rem" } as CSSProperties}>
      <AppSidebar />
      <div className="min-w-0 flex-1 pb-32 md:pb-12">{children}</div>
      <BottomBar />
      <CommandPalette />
    </SidebarProvider>
  );
};
