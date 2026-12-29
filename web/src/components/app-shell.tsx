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
import type { ReactNode } from "react";

import Logo from "@/components/cats/logo";
import { CommandPalette, palette } from "@/components/command-palette";
import { EntityAvatar } from "@/components/entity-avatar";
import { useGroupId } from "@/components/group-context";
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import { buttonVariants } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
} from "@/components/ui/sidebar";
import { friendIn, groupTitle, useSummaries } from "@/lib/store/hooks";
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

/** The sidebar lists the groups used last. Home and search have them all. */
const MOST_GROUPS = 8;

const AppSidebar = () => {
  const path = useLocation({ select: (location) => location.pathname });
  const current = useGroupId();
  const groups = useSummaries().slice(0, MOST_GROUPS);
  const add = useAddLink();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 pt-5">
        <Logo className="mx-3 mb-2 h-11 self-start text-forest group-data-[collapsible=icon]:hidden dark:text-lime" />
        <SidebarMenu className="gap-2">
          <SidebarMenuItem>
            <SidebarMenuButton
              aria-keyshortcuts={SHORTCUTS.add}
              className="bg-sidebar-primary font-semibold text-sidebar-primary-foreground hover:bg-sidebar-primary/85 hover:text-sidebar-primary-foreground active:bg-sidebar-primary/85 active:text-sidebar-primary-foreground"
              render={<Link {...add} />}
              tooltip="Add expense"
            >
              <PlusIcon weight="bold" />
              <span className="group-data-[collapsible=icon]:hidden">Add expense</span>
              <Shortcut
                className="ml-auto bg-forest/10 text-current group-data-[collapsible=icon]:hidden"
                name="add"
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              aria-keyshortcuts="Control+K Meta+K"
              render={<DialogTrigger handle={palette} />}
              tooltip="Search"
              variant="outline"
            >
              <MagnifyingGlassIcon />
              <span className="group-data-[collapsible=icon]:hidden">Search</span>
              <Shortcut className="ml-auto group-data-[collapsible=icon]:hidden" name="search" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {TABS.map(({ icon: Icon, label, to }) => (
                  <SidebarMenuItem key={to}>
                    <SidebarMenuButton
                      isActive={path === to}
                      render={<Link activeOptions={{ exact: true }} to={to} />}
                      tooltip={label}
                    >
                      <Icon weight={path === to ? "fill" : "regular"} />
                      <span className="group-data-[collapsible=icon]:hidden">{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
        {groups.length > 0 ? (
          <nav aria-label="Groups and friends">
            <SidebarGroup>
              <SidebarGroupLabel>Recent</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {groups.map((summary) => {
                    const { group } = summary;
                    const friend = group.direct ? friendIn(summary) : undefined;
                    return (
                      <SidebarMenuItem key={group.id}>
                        <SidebarMenuButton
                          isActive={current === group.id}
                          render={<Link params={{ groupId: group.id }} to="/groups/$groupId" />}
                          tooltip={groupTitle(summary)}
                        >
                          <EntityAvatar
                            className="size-5"
                            id={friend ? (friend.userId ?? friend.id) : group.id}
                            image={friend?.image}
                            kind={friend ? undefined : "group"}
                          />
                          <span className="group-data-[collapsible=icon]:hidden">
                            {groupTitle(summary)}
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </nav>
        ) : null}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
};

const BottomBar = () => (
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
    <Link
      {...useAddLink()}
      aria-label="Add expense"
      className={cn(buttonVariants({ size: "icon-lg" }), "size-15 shadow-lg shadow-black/10")}
    >
      <PlusIcon weight="bold" />
    </Link>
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
    // The sidebar saves its state in this cookie but leaves reading it to us.
    <SidebarProvider defaultOpen={!document.cookie.includes("sidebar_state=false")}>
      <AppSidebar />
      <div className="min-w-0 flex-1 pb-32 md:pb-12">{children}</div>
      <BottomBar />
      <CommandPalette />
    </SidebarProvider>
  );
};
