import { useCurrentGroup } from "@/components/group-context";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import { budgetSpent, spentByMonth, type Budget } from "@/lib/budget";
import { today } from "@/lib/dates";
import { formatMoney } from "@/lib/money/format";

/** The group's budget and what is used of it, or null without one. */
export const useBudget = () => {
  const { expenses, group } = useCurrentGroup();
  if (!group.budget) return null;
  const { amount, period }: Budget = group.budget;
  const spent = budgetSpent(group.budget, spentByMonth(expenses), today().slice(0, 7));
  const money = (units: number) => formatMoney(units, group.currency);
  return {
    amount,
    left: spent > amount ? `${money(spent - amount)} over` : `${money(amount - spent)} left`,
    spent,
    text: `${money(spent)} of ${money(amount)}${period === "month" ? " this month" : ""}`,
  };
};

export const BudgetBar = () => {
  const budget = useBudget();
  if (!budget) return null;
  return (
    <Progress
      className="mb-6 gap-y-2 rounded-3xl bg-card p-5 [&>[data-slot=progress-track]]:mt-1 [&>[data-slot=progress-track]]:h-3 [&>[data-slot=progress-track]]:bg-background"
      max={budget.amount}
      value={Math.min(budget.spent, budget.amount)}
    >
      <ProgressLabel className="text-base font-semibold tabular-nums">{budget.text}</ProgressLabel>
      <span className="text-muted-foreground tabular-nums">{budget.left}</span>
    </Progress>
  );
};
