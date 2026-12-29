import {
  ArrowLeftIcon,
  DotsThreeIcon,
  HandCoinsIcon,
  PlusIcon,
  ReceiptIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";

import { BalanceHero } from "@/components/balance-hero";
import { EntityAvatar } from "@/components/entity-avatar";
import { AvatarGroup } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CATEGORIES, type Category } from "@/lib/categories";
import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/utils";

export interface GroupView {
  balance: number;
  currency: string;
  debts: { amount: number; from: { id: string; name: string }; to: { id: string; name: string } }[];
  expenses: {
    amount: number;
    category: Category;
    id: string;
    month: string;
    /** The reader's part: positive when they lent, negative when they borrowed. */
    net: number;
    payer: string;
    title: string;
  }[];
  id: string;
  members: { id: string; name: string }[];
  name: string;
}

const ACTIONS = [
  { icon: PlusIcon, label: "Add" },
  { icon: HandCoinsIcon, label: "Settle up" },
  { icon: ReceiptIcon, label: "Scan" },
  { icon: UserPlusIcon, label: "Invite" },
];

export const GroupScreen = ({ group }: { group: GroupView }) => {
  const months = [...new Set(group.expenses.map((expense) => expense.month))];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6 md:pt-6">
      <div className="flex items-center justify-between">
        <Button aria-label="Back" className="bg-muted" size="icon" variant="ghost">
          <ArrowLeftIcon weight="bold" />
        </Button>
        <Button aria-label="Group options" className="bg-muted" size="icon" variant="ghost">
          <DotsThreeIcon weight="bold" />
        </Button>
      </div>

      <header className="mt-6 flex items-center gap-4">
        <EntityAvatar className="size-14" id={group.id} kind="group" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{group.name}</h1>
          <div className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
            <AvatarGroup>
              {group.members.slice(0, 4).map((member) => (
                <EntityAvatar className="size-6" id={member.id} key={member.id} />
              ))}
            </AvatarGroup>
            {group.members.length} people
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <BalanceHero balance={group.balance} currency={group.currency} />

          <div className="mx-auto mt-6 grid max-w-md grid-cols-4">
            {ACTIONS.map(({ icon: Icon, label }) => (
              <button
                className="group/action flex flex-col items-center gap-2 text-xs font-semibold outline-none"
                key={label}
                type="button"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-focus-visible/action:ring-2 group-focus-visible/action:ring-ring group-focus-visible/action:ring-offset-2 group-active/action:scale-95">
                  <Icon className="size-6" weight="bold" />
                </span>
                {label}
              </button>
            ))}
          </div>

          {months.map((month) => (
            <section className="mt-8" key={month}>
              <h2 className="border-b pb-2 text-sm font-medium text-muted-foreground">{month}</h2>
              <ul>
                {group.expenses
                  .filter((expense) => expense.month === month)
                  .map(({ amount, category, id, net, payer, title }) => {
                    const { color, icon: Icon } = CATEGORIES[category];
                    return (
                      <li key={id}>
                        <button
                          className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-2xl px-2 py-3 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                          type="button"
                        >
                          <span
                            className="flex size-11 shrink-0 items-center justify-center rounded-full text-forest"
                            style={{ backgroundColor: color }}
                          >
                            <Icon className="size-5.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{title}</span>
                            <span className="block truncate text-sm text-muted-foreground">
                              {payer} paid {formatMoney(amount, group.currency)}
                            </span>
                          </span>
                          <span className="shrink-0 text-right tabular-nums">
                            {net === 0 ? null : (
                              <span
                                className={cn(
                                  "block font-semibold",
                                  net > 0 ? "text-positive" : net < 0 && "text-destructive",
                                )}
                              >
                                {formatMoney(Math.abs(net), group.currency)}
                              </span>
                            )}
                            <span className="block text-sm text-muted-foreground">
                              {net > 0 ? "you lent" : net < 0 ? "you borrowed" : "not involved"}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>

        <section className="lg:order-none">
          <h2 className="text-lg font-semibold tracking-tight">Who pays whom</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {group.debts.map(({ amount, from, to }) => (
              <li className="flex items-center gap-3 rounded-3xl bg-card p-4" key={from.id + to.id}>
                <AvatarGroup>
                  <EntityAvatar className="size-9" id={from.id} />
                  <EntityAvatar className="size-9" id={to.id} />
                </AvatarGroup>
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">{from.name}</span> pays{" "}
                  <span className="font-semibold">{to.name}</span>
                </p>
                <p className="font-semibold tabular-nums">{formatMoney(amount, group.currency)}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
};
