import { Dialog } from "@base-ui/react/dialog";
import {
  ChartBarIcon,
  ClockCounterClockwiseIcon,
  GearSixIcon,
  HandCoinsIcon,
  HouseSimpleIcon,
  MoonIcon,
  PlusIcon,
  UserCircleIcon,
  UserPlusIcon,
  UsersIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { useLiveQuery } from "@tanstack/react-db";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useNavigate, type NavigateOptions } from "@tanstack/react-router";
import { useState } from "react";

import { EntityAvatar } from "@/components/entity-avatar";
import { CategoryCircle } from "@/components/expense-row";
import { useGroupId } from "@/components/group-context";
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { toggleTheme } from "@/lib/display";
import { formatMoney } from "@/lib/money/format";
import { showDate } from "@/lib/show-date";
import { friendIn, groupTitle, useStore, useSummaries } from "@/lib/store/hooks";

/** Lets any button open the palette: `<DialogTrigger handle={palette}>`. */
export const palette = Dialog.createHandle();

const MOST_EXPENSES = 8;

const hasWords = (text: string, search: string) => {
  const inside = text.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => inside.includes(word));
};

/** Search and every main action, one shortcut away. */
export const CommandPalette = () => {
  useHotkey(SHORTCUTS.search, () => (palette.isOpen ? palette.close() : palette.open(null)), {
    meta: { name: "Search" },
  });
  return (
    <CommandDialog
      className="top-4 sm:top-1/3 sm:max-w-lg"
      description="Find an expense, group or action"
      handle={palette}
      title="Search"
    >
      <Commands />
    </CommandDialog>
  );
};

const Commands = () => {
  const navigate = useNavigate();
  const store = useStore();
  const summaries = useSummaries();
  const groupId = useGroupId();
  const [search, setSearch] = useState("");
  const { data: expenses } = useLiveQuery({
    query: (q) => q.from({ e: store.expenses }).orderBy(({ e }) => e.date, "desc"),
  });

  const run = (action: () => unknown) => {
    palette.close();
    void action();
  };
  const go = (to: NavigateOptions) => run(() => navigate(to));

  const titles = new Map(summaries.map((summary) => [summary.group.id, groupTitle(summary)]));
  const found =
    search.trim().length < 2
      ? []
      : expenses
          .filter(
            (expense) => titles.has(expense.groupId) && hasWords(expense.title, search.trim()),
          )
          .slice(0, MOST_EXPENSES);

  return (
    <Command
      filter={(value, typed, keywords) =>
        hasWords(keywords?.join(" ") || value, typed.trim()) ? 1 : 0
      }
    >
      <CommandInput
        onValueChange={setSearch}
        placeholder="Search expenses, groups and actions"
        value={search}
      />
      <CommandList>
        <CommandEmpty>Nothing matches “{search.trim()}”.</CommandEmpty>
        {found.length > 0 ? (
          <CommandGroup heading="Expenses">
            {found.map((expense) => (
              <CommandItem
                key={expense.id}
                keywords={[expense.title]}
                onSelect={() =>
                  go({
                    params: { expenseId: expense.id, groupId: expense.groupId },
                    to: "/groups/$groupId/expenses/$expenseId",
                  })
                }
                value={expense.id}
              >
                <CategoryCircle
                  category={expense.category}
                  className="size-8"
                  payment={expense.kind === "payment"}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{expense.title}</span>
                  <span className="block truncate text-muted-foreground">
                    {titles.get(expense.groupId)}, {showDate(expense.date)}
                  </span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(expense.amount, expense.currency)}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {groupId && titles.has(groupId) ? (
          <CommandGroup heading={titles.get(groupId)}>
            <CommandItem onSelect={() => go({ params: { groupId }, to: "/groups/$groupId/add" })}>
              <PlusIcon />
              Add expense here
              <CommandShortcut>
                <Shortcut name="add" />
              </CommandShortcut>
            </CommandItem>
            <CommandItem
              onSelect={() => go({ params: { groupId }, to: "/groups/$groupId/settle" })}
            >
              <HandCoinsIcon />
              Settle up
              <CommandShortcut>
                <Shortcut name="settle" />
              </CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => go({ params: { groupId }, to: "/groups/$groupId/stats" })}>
              <ChartBarIcon />
              Spending
            </CommandItem>
            <CommandItem
              onSelect={() => go({ params: { groupId }, to: "/groups/$groupId/settings" })}
            >
              <GearSixIcon />
              Group settings
            </CommandItem>
          </CommandGroup>
        ) : null}

        <CommandGroup heading="Actions">
          {groupId ? null : (
            <CommandItem onSelect={() => go({ to: "/add" })}>
              <PlusIcon />
              Add expense
              <CommandShortcut>
                <Shortcut name="add" />
              </CommandShortcut>
            </CommandItem>
          )}
          <CommandItem onSelect={() => go({ to: "/groups/new" })}>
            <UsersThreeIcon />
            New group
          </CommandItem>
          <CommandItem onSelect={() => go({ search: { friend: true }, to: "/groups/new" })}>
            <UserPlusIcon />
            Add a friend
          </CommandItem>
          <CommandItem
            keywords={["Switch between light and dark theme"]}
            onSelect={() => run(toggleTheme)}
          >
            <MoonIcon />
            Switch between light and dark
          </CommandItem>
        </CommandGroup>

        {summaries.length > 0 ? (
          <CommandGroup heading="Groups and friends">
            {summaries.map((summary) => {
              const { group } = summary;
              const friend = group.direct ? friendIn(summary) : undefined;
              return (
                <CommandItem
                  key={group.id}
                  keywords={[groupTitle(summary)]}
                  onSelect={() => go({ params: { groupId: group.id }, to: "/groups/$groupId" })}
                  value={group.id}
                >
                  <EntityAvatar
                    className="size-6"
                    id={friend ? (friend.userId ?? friend.id) : group.id}
                    image={friend?.image}
                    kind={friend ? undefined : "group"}
                  />
                  <span className="truncate">{groupTitle(summary)}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ) : null}

        <CommandGroup heading="Go to">
          <CommandItem onSelect={() => go({ to: "/" })}>
            <HouseSimpleIcon />
            Home
          </CommandItem>
          <CommandItem onSelect={() => go({ to: "/friends" })}>
            <UsersIcon />
            Friends
          </CommandItem>
          <CommandItem onSelect={() => go({ to: "/activity" })}>
            <ClockCounterClockwiseIcon />
            Activity
          </CommandItem>
          <CommandItem onSelect={() => go({ to: "/account" })}>
            <UserCircleIcon />
            Account
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
};
