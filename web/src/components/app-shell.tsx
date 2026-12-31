import {
  ChartBarIcon,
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
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import { buttonVariants } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import {
  Sidebar,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { groupTitle, useInvites, useSummaries, useTones } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

const TABS = [
  { icon: HouseSimpleIcon, label: "Home", to: "/" },
  { icon: UsersIcon, label: "Friends", to: "/friends" },
  { icon: ClockCounterClockwiseIcon, label: "Activity", to: "/activity" },
  { icon: UserCircleIcon, label: "Account", to: "/account" },
] as const;

/** On phones, Home leads to it. Four tabs are enough there. */
const SIDEBAR = [
  ...TABS.slice(0, 3),
  { icon: ChartBarIcon, label: "Spending", to: "/spending" } as const,
  ...TABS.slice(3),
];

/** Inside a group it adds there. Anywhere else it asks which group first. */
const useAddLink = () => {
  const groupId = useGroupId();
  return groupId
    ? linkOptions({ params: { groupId }, to: "/groups/$groupId/add" })
    : linkOptions({ search: { open: "add" }, to: "." });
};

/** On Home while someone waits for an answer. */
const InviteDot = ({ className, to }: { className?: string; to: string }) => {
  const { length } = useInvites();
  if (to !== "/" || length === 0) return null;
  return (
    <span className={cn("size-2 rounded-full bg-destructive", className)}>
      <span className="sr-only">{length === 1 ? "1 invite" : `${length} invites`}</span>
    </span>
  );
};

const AppSidebar = () => {
  const path = useLocation({ select: (location) => location.pathname });
  const groupId = useGroupId();
  const groups = useSummaries().filter(({ group }) => !group.direct);
  const tones = useTones();
  return (
    <Sidebar className="sticky top-0 hidden h-svh gap-6 px-4 py-6 md:flex" collapsible="none">
      <Logo className="mx-2 h-11 shrink-0 self-start text-forest dark:text-lime" />
      <Link
        {...useAddLink()}
        aria-keyshortcuts={SHORTCUTS.add}
        className={buttonVariants({ size: "lg" })}
      >
        <PlusIcon data-icon="inline-start" weight="bold" />
        Add expense
        <Shortcut className="bg-forest/10 text-current" name="add" />
      </Link>
      <nav aria-label="Main">
        <SidebarMenu className="gap-1">
          {SIDEBAR.map(({ icon: Icon, label, to }) => (
            <SidebarMenuItem key={to}>
              <SidebarMenuButton
                isActive={path === to}
                render={<Link activeOptions={{ exact: true }} to={to} />}
              >
                <Icon weight={path === to ? "fill" : "regular"} />
                {label}
                <InviteDot className="ml-auto" to={to} />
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
      {groups.length > 0 ? (
        <nav aria-labelledby="sidebar-groups" className="flex min-h-0 flex-col">
          <div className="flex items-center justify-between pb-1 pl-4">
            <h2 className="text-sm font-medium" id="sidebar-groups">
              Groups
            </h2>
            <Link
              aria-label="New group"
              className={cn(
                buttonVariants({ size: "icon-sm", variant: "ghost" }),
                "hover:bg-sidebar-accent",
              )}
              search={{ open: "group" }}
              to="."
            >
              <PlusIcon weight="bold" />
            </Link>
          </div>
          {/* The padding keeps the focus rings from being cut off. */}
          <SidebarMenu className="-m-1 w-auto gap-1 overflow-y-auto p-1">
            {groups.map((summary) => (
              <SidebarMenuItem key={summary.group.id}>
                <SidebarMenuButton
                  isActive={summary.group.id === groupId}
                  render={<Link params={{ groupId: summary.group.id }} to="/groups/$groupId" />}
                >
                  <span
                    aria-hidden="true"
                    className="size-5 shrink-0 rounded-md"
                    style={{ backgroundColor: tones.get(summary.group.id) }}
                  />
                  <span>{groupTitle(summary)}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </nav>
      ) : null}
    </Sidebar>
  );
};

const AddButton = () => (
  <Link
    {...useAddLink()}
    aria-label="Add expense"
    className={cn(buttonVariants({ size: "icon-lg" }), "size-15 shadow-lg shadow-black/10")}
  >
    <PlusIcon weight="bold" />
  </Link>
);

const BottomBar = () => (
  <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 bg-linear-to-t from-background to-background/0 to-65% px-4 *:pointer-events-auto pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
    <nav aria-label="Main" className="grid flex-1 grid-cols-4 rounded-full frosted p-1">
      {TABS.map(({ icon: Icon, label, to }) => (
        <Link
          activeOptions={{ exact: true }}
          activeProps={{ className: "bg-foreground/10 font-semibold text-foreground" }}
          className="relative flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
          inactiveProps={{ className: "text-muted-foreground" }}
          key={to}
          to={to}
        >
          {({ isActive }) => (
            <>
              <Icon className="size-5.5" weight={isActive ? "fill" : "regular"} />
              {label}
              <InviteDot className="absolute top-2 left-[calc(50%+0.75rem)]" to={to} />
            </>
          )}
        </Link>
      ))}
    </nav>
    <AddButton />
  </div>
);

/** These have their own bar at the bottom, and a stray key must not leave them. */
const FORMS = /^\/groups\/[^/]+\/(add|import|repeating\/.+|expenses\/.+\/edit)$/;

/** A floating bar on phones, a sidebar on wider screens. */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const groupId = useGroupId();
  const add = useAddLink();
  const isForm = useLocation({ select: ({ pathname }) => FORMS.test(pathname) });
  useHotkey(SHORTCUTS.add, () => void navigate(add), {
    enabled: !isForm,
    meta: { name: "Add expense" },
  });
  useHotkey(
    SHORTCUTS.settle,
    () => {
      if (groupId) void navigate({ params: { groupId }, to: "/groups/$groupId/settle" });
    },
    { enabled: groupId !== undefined && !isForm, meta: { name: "Settle up" } },
  );

  return (
    <SidebarProvider
      className="md:bg-sidebar"
      style={{ "--sidebar-width": "16rem" } as CSSProperties}
    >
      <AppSidebar />
      {/* On wider screens the page is a sheet lying in the sidebar's frame. */}
      <div
        className={cn(
          "min-w-0 flex-1 md:my-3 md:mr-3 md:overflow-clip md:rounded-[2rem] md:bg-background",
          isForm ? "pb-2" : "pb-32 md:pb-12",
        )}
      >
        {children}
      </div>
      {isForm ? null : <BottomBar />}
      <CommandPalette />
    </SidebarProvider>
  );
};
