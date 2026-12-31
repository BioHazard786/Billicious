import {
  ChartDonutIcon,
  GearSixIcon,
  HandCoinsIcon,
  PlusIcon,
  UserPlusIcon,
  type Icon,
} from "@phosphor-icons/react";
import { Link, Outlet, createFileRoute, useChildMatches } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";

import Split from "@/components/cats/split";
import { useBudget } from "@/components/budget-bar";
import { Segments } from "@/components/choices";
import { DebtList } from "@/components/debt-list";
import { ExpenseRow } from "@/components/expense-row";
import { FitAmount } from "@/components/fit-amount";
import { useCurrentGroup } from "@/components/group-context";
import { GroupGate } from "@/components/group-gate";
import { GroupFaces } from "@/components/group-faces";
import { placeStatus } from "@/components/invite-people";
import { Overlay } from "@/components/overlay";
import { ListHeading, PosterPage, TopBar, roundButton } from "@/components/page";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { formatMoney } from "@/lib/money/format";
import { showDay } from "@/lib/show-date";
import { friendIn, groupTitle, useTones } from "@/lib/store/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/_tabs/groups/$groupId")({ component: Group });

/** Quick things lie over the group's page. The rest are pages of their own. */
const QUICK = new Set<string>([
  "/_app/_tabs/groups/$groupId/expenses/$expenseId/",
  "/_app/_tabs/groups/$groupId/settle",
]);

function Group() {
  const { groupId } = Route.useParams();
  const [child] = useChildMatches();
  const tone = useTones().get(groupId);
  if (child && !QUICK.has(child.routeId)) {
    return (
      <GroupGate>
        <Outlet />
      </GroupGate>
    );
  }
  return (
    <GroupGate>
      <GroupHome />
      {child ? (
        <Overlay key={groupId} parent={{ params: { groupId }, to: "/groups/$groupId" }}>
          {/* It is drawn elsewhere in the page, so it needs the color again. */}
          <div className="contents" style={{ "--tone": tone } as CSSProperties}>
            <Outlet />
          </div>
        </Overlay>
      ) : null}
    </GroupGate>
  );
}

const ACTION = "group/action flex flex-col items-center gap-2 text-xs font-semibold outline-none";

const ActionFace = ({ children, icon: Glyph }: { children: ReactNode; icon: Icon }) => (
  <>
    <span className="flex size-14 items-center justify-center rounded-full tone-flip transition-transform group-focus-visible/action:ring-2 group-focus-visible/action:ring-ring group-focus-visible/action:ring-offset-2 group-focus-visible/action:ring-offset-transparent group-active/action:scale-95">
      <Glyph className="size-6" weight="bold" />
    </span>
    {children}
  </>
);

const GroupHome = () => {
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
  const budget = useBudget();

  return (
    <PosterPage
      className="tone"
      // Another group is another color, for the browser's bar too.
      key={group.id}
      poster={
        <>
          <TopBar back={{ to: group.direct ? "/friends" : "/" }}>
            <Link
              aria-label="Group settings"
              className={roundButton}
              params={params}
              to="/groups/$groupId/settings"
            >
              <GearSixIcon weight="bold" />
            </Link>
          </TopBar>
          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-end lg:gap-x-12">
            <header className="@container min-w-0">
              <div className="flex items-center gap-4">
                <div className="min-w-0 max-lg:flex-1">
                  <h1 className="line-clamp-2 text-2xl font-semibold tracking-tight break-words">
                    {title}
                  </h1>
                  <p>
                    {friend
                      ? friend.userId
                        ? "On Billicious"
                        : {
                            invited: "Invited",
                            "not joined": "Hasn’t joined yet",
                            "said no": "Said no",
                          }[placeStatus(friend)]
                      : active.length === 1
                        ? "Only you so far"
                        : `${active.length} people`}
                  </p>
                </div>
                <GroupFaces group={group} me={me} members={members} />
              </div>
              {balance === 0 ? null : (
                <p className="mt-8 text-lg font-semibold">
                  {balance > 0 ? "You’re owed" : "You owe"}
                </p>
              )}
              <FitAmount className={balance === 0 ? "mt-10" : "mt-3"} size={7}>
                {amount}
              </FitAmount>
              {budget ? (
                <Link
                  className="mt-4 inline-block font-medium tabular-nums underline underline-offset-4"
                  params={params}
                  to="/groups/$groupId/stats"
                >
                  Budget: {budget.text}
                </Link>
              ) : null}
            </header>
            <div className="grid auto-cols-fr grid-flow-col">
              <Link className={ACTION} params={params} to="/groups/$groupId/add">
                <ActionFace icon={PlusIcon}>Add</ActionFace>
              </Link>
              <Link className={ACTION} params={params} to="/groups/$groupId/settle">
                <ActionFace icon={HandCoinsIcon}>Settle up</ActionFace>
              </Link>
              <Link className={ACTION} params={params} to="/groups/$groupId/stats">
                <ActionFace icon={ChartDonutIcon}>Spending</ActionFace>
              </Link>
              {friend?.userId ? null : (
                <Link className={ACTION} search={{ open: "invite", place: friend?.id }} to=".">
                  <ActionFace icon={UserPlusIcon}>Invite</ActionFace>
                </Link>
              )}
            </div>
          </div>
        </>
      }
    >
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_20rem]">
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
          <section
            className={cn("lg:col-start-2 lg:row-start-1", shown === "expenses" && "max-lg:hidden")}
          >
            <h2 className="mb-3 text-xl font-semibold tracking-tight max-lg:sr-only">
              Who pays whom
            </h2>
            <DebtList />
          </section>
        ) : null}

        <div
          className={cn(
            "min-w-0 lg:col-start-1 lg:row-start-1",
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
                    ? "Invite people or add them by name, then add the first expense."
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
                        own={group.categories}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </PosterPage>
  );
};
