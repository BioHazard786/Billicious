import { useCurrentGroup } from "@/components/group-context";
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
