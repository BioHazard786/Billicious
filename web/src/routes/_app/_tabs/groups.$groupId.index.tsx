import {
  ChartDonutIcon,
  GearSixIcon,
  HandCoinsIcon,
  PlusIcon,
  UserPlusIcon,
  type Icon,
} from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { BalanceHero } from "@/components/balance-hero";
import Split from "@/components/cats/split";
import { DebtList } from "@/components/debt-list";
import { EntityAvatar } from "@/components/entity-avatar";
import { ExpenseRow } from "@/components/expense-row";
import { useCurrentGroup } from "@/components/group-context";
import { Page, TopBar } from "@/components/page";
import { AvatarGroup } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { toast } from "@/components/ui/toast";
import { shareInvite } from "@/lib/share-invite";
import { showMonth } from "@/lib/show-date";
import { friendIn, groupTitle } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId/")({ component: GroupHome });

const ACTION = "group/action flex flex-col items-center gap-2 text-xs font-semibold outline-none";

const ActionFace = ({ children, icon: Glyph }: { children: ReactNode; icon: Icon }) => (
  <>
    <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-focus-visible/action:ring-2 group-focus-visible/action:ring-ring group-focus-visible/action:ring-offset-2 group-active/action:scale-95">
      <Glyph className="size-6" weight="bold" />
    </span>
    {children}
  </>
);

function GroupHome() {
  const data = useCurrentGroup();
  const { active, balances, debts, expenses, group, me, members } = data;
  const months = [...Map.groupBy(expenses, (expense) => showMonth(expense.date))];
  const friend = group.direct ? friendIn(data) : undefined;
  const title = groupTitle(data);
  const params = { groupId: group.id };

  const invite = () =>
    group.inviteToken
      ? shareInvite(group.inviteToken, group.name)
      : toast.add({ title: "Connect once to get this group’s invite link", type: "info" });

  return (
    <Page>
      <TopBar back={{ to: group.direct ? "/friends" : "/" }}>
        <Link
          aria-label="Group settings"
          className={cn(buttonVariants({ size: "icon", variant: "ghost" }), "bg-muted")}
          params={params}
          to="/groups/$groupId/settings"
        >
          <GearSixIcon weight="bold" />
        </Link>
      </TopBar>

      <header className="mt-6 flex items-center gap-4">
        {friend ? (
          <EntityAvatar className="size-14" id={friend.userId ?? friend.id} image={friend.image} />
        ) : (
          <EntityAvatar className="size-14" id={group.id} kind="group" />
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
          <div className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
            {friend ? (
              friend.userId ? (
                "On Billicious"
              ) : (
                "Hasn’t joined yet"
              )
            ) : (
              <>
                <AvatarGroup>
                  {active.slice(0, 4).map((member) => (
                    <EntityAvatar
                      className="size-6"
                      id={member.userId ?? member.id}
                      image={member.image}
                      key={member.id}
                    />
                  ))}
                </AvatarGroup>
                {active.length === 1 ? "Only you so far" : `${active.length} people`}
              </>
            )}
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <BalanceHero balance={balances[me.id] ?? 0} currency={group.currency} />
          <div className="mx-auto mt-6 grid max-w-md grid-cols-4">
            <Link className={ACTION} params={params} to="/groups/$groupId/add">
              <ActionFace icon={PlusIcon}>Add</ActionFace>
            </Link>
            <Link className={ACTION} params={params} to="/groups/$groupId/settle">
              <ActionFace icon={HandCoinsIcon}>Settle up</ActionFace>
            </Link>
            <Link className={ACTION} params={params} to="/groups/$groupId/stats">
              <ActionFace icon={ChartDonutIcon}>Spending</ActionFace>
            </Link>
            <button className={ACTION} onClick={invite} type="button">
              <ActionFace icon={UserPlusIcon}>Invite</ActionFace>
            </button>
          </div>
        </div>

        {debts.length > 0 ? (
          <section className="lg:row-span-2">
            <h2 className="mb-3 text-lg font-semibold tracking-tight">Who pays whom</h2>
            <DebtList />
          </section>
        ) : null}

        <div className="min-w-0 lg:col-start-1">
          {months.length === 0 ? (
            <Empty className="py-8">
              <EmptyHeader>
                <EmptyMedia>
                  <Split className="h-36 text-forest dark:text-lime" />
                </EmptyMedia>
                <EmptyDescription>
                  {active.length === 1
                    ? "Invite people, or add them by name in settings, then add the first expense."
                    : "Nothing here yet. Add the first expense."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            months.map(([month, rows]) => (
              <section className="mb-8" key={month}>
                <h2 className="border-b pb-2 text-sm font-medium text-muted-foreground">{month}</h2>
                <ul>
                  {rows.map((expense) => (
                    <li
                      className="[contain-intrinsic-size:auto_4.25rem] [content-visibility:auto]"
                      key={expense.id}
                    >
                      <ExpenseRow
                        expense={expense}
                        groupCurrency={group.currency}
                        meId={me.id}
                        members={members}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </Page>
  );
}
