import {
  ChartDonutIcon,
  GearSixIcon,
  HandCoinsIcon,
  PlusIcon,
  UserPlusIcon,
  type Icon,
} from "@phosphor-icons/react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import Split from "@/components/cats/split";
import { Segments } from "@/components/choices";
import { DebtList } from "@/components/debt-list";
import { EntityAvatar } from "@/components/entity-avatar";
import { ExpenseRow } from "@/components/expense-row";
import { FitAmount } from "@/components/fit-amount";
import { useCurrentGroup } from "@/components/group-context";
import { ListHeading, Page, TopBar } from "@/components/page";
import { AvatarGroup } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { toast } from "@/components/ui/toast";
import { shareInvite } from "@/lib/share-invite";
import { formatMoney } from "@/lib/money/format";
import { showDay } from "@/lib/show-date";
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
  const days = [...Map.groupBy(expenses, (expense) => expense.date)];
  // Phones show one list at a time. Wider screens have room for both.
  const [shown, setShown] = useState<"balances" | "expenses">("expenses");
  const balance = balances[me.id] ?? 0;
  const amount = balance === 0 ? "All settled" : formatMoney(Math.abs(balance), group.currency);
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

      <div className="mt-2 grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <header className="@container flex flex-col items-center text-center">
            {friend ? (
              <EntityAvatar
                className="size-16"
                id={friend.userId ?? friend.id}
                image={friend.image}
              />
            ) : (
              <AvatarGroup className="-space-x-3">
                {active.slice(0, 4).map((member) => (
                  <EntityAvatar
                    className="size-14"
                    id={member.userId ?? member.id}
                    image={member.image}
                    key={member.id}
                  />
                ))}
              </AvatarGroup>
            )}
            <h1 className="mt-3 max-w-full truncate text-xl font-semibold tracking-tight">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {friend
                ? friend.userId
                  ? "On Billicious"
                  : "Hasn’t joined yet"
                : active.length === 1
                  ? "Only you so far"
                  : `${active.length} people`}
            </p>
            {balance === 0 ? null : (
              <p className="mt-5 font-medium">{balance > 0 ? "You’re owed" : "You owe"}</p>
            )}
            <FitAmount className={balance === 0 ? "mt-6" : "mt-2"} size={3.25}>
              {amount}
            </FitAmount>
          </header>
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
          <div className="lg:hidden">
            <Segments
              label="Show"
              onChange={setShown}
              options={[
                { label: "Expenses", value: "expenses" },
                { label: "Who pays whom", value: "balances" },
              ]}
              value={shown}
            />
          </div>
        ) : null}

        {debts.length > 0 ? (
          <section className={cn("lg:row-span-2", shown === "expenses" && "max-lg:hidden")}>
            <h2 className="mb-3 text-xl font-semibold tracking-tight max-lg:sr-only">
              Who pays whom
            </h2>
            <DebtList />
          </section>
        ) : null}

        <div
          className={cn(
            "min-w-0 lg:col-start-1",
            debts.length > 0 && shown === "balances" && "max-lg:hidden",
          )}
        >
          {days.length === 0 ? (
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
            days.map(([day, rows]) => (
              <section className="mb-6" key={day}>
                <ListHeading>{showDay(day)}</ListHeading>
                <ul className="mt-1">
                  {rows.map((expense) => (
                    <li
                      className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]"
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
