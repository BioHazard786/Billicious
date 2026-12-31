import { FitAmount } from "@/components/fit-amount";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { today } from "@/lib/dates";
import { formatMoney } from "@/lib/money/format";
import { showMonthName } from "@/lib/show-date";
import { comparison, lastMonths, sum, type Cost } from "@/lib/spending";

/** What the big number means: "₹2,300 less than usual by now". */
const describe = (costs: Cost[], month: string, money: (amount: number) => string) => {
  const found = comparison(costs, month);
  // With only last month to go by, Pace says it, and bigger.
  if (!found || (found.isNow && found.only)) return null;
  const { difference, isNow, only } = found;
  const than = only ? showMonthName(only) : "usual";
  const rest = `${than}${isNow ? " by now" : ""}`;
  if (difference === 0) return `The same as ${rest}`;
  return `${money(Math.abs(difference))} ${difference < 0 ? "less" : "more"} than ${rest}`;
};

/** This month once it has something, or else everything there is. */
export const firstPeriod = (costs: Cost[]) => {
  const month = today().slice(0, 7);
  return costs.some((cost) => cost.month === month) ? month : null;
};

/** The one big number, a sentence about it, and the choice of period. */
export const Headline = ({
  costs,
  currency,
  onPick,
  picked,
}: {
  costs: Cost[];
  currency: string;
  onPick: (month: string | null) => void;
  picked: string | null;
}) => {
  const money = (amount: number) => formatMoney(amount, currency);
  const shown = picked ? costs.filter(({ month }) => month === picked) : costs;
  const months = lastMonths(
    costs.reduce((least, { month }) => (month < least ? month : least), today().slice(0, 7)),
  ).toReversed();
  const story = picked ? describe(costs, picked, money) : null;

  return (
    <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
      <div className="@container min-w-60 flex-1">
        <FitAmount size={5.5}>{money(sum(shown))}</FitAmount>
        <p className="mt-4 text-muted-foreground tabular-nums">
          {picked ? `in ${showMonthName(picked)}` : "in all"}
          {story ? `. ${story}.` : ""}
        </p>
      </div>
      {/* Also the way to pick a month without the chart. */}
      <NativeSelect
        aria-label="Period"
        className="w-auto shrink-0"
        onChange={(event) => onPick(event.currentTarget.value || null)}
        value={picked ?? ""}
      >
        <NativeSelectOption value="">All time</NativeSelectOption>
        {months.map((month) => (
          <NativeSelectOption
            aria-label={`${showMonthName(month)}, ${money(sum(costs.filter((cost) => cost.month === month)))}`}
            key={month}
            value={month}
          >
            {showMonthName(month)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
};
