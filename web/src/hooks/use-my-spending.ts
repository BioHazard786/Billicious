import { useSummaries, type GroupSummary } from "@/lib/store/hooks";

/** The groups with any spending, by currency, the one with the most expenses first. */
export const useMySpending = () => {
  const count = (groups: GroupSummary[]) =>
    groups.reduce((all, { expenses }) => all + expenses.length, 0);
  const groups = useSummaries().filter(({ expenses }) =>
    expenses.some(({ kind }) => kind !== "payment"),
  );
  return [...Map.groupBy(groups, ({ group }) => group.currency)]
    .map(([currency, own]) => ({ currency, groups: own }))
    .toSorted((a, b) => count(b.groups) - count(a.groups));
};
