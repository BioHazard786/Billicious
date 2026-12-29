import { cn } from "@/lib/utils";

/** The amount being typed. It shrinks to stay on one line and needs a parent with `@container`. */
export const AmountInput = ({
  className,
  onChange,
  value,
  ...props
}: Omit<React.ComponentProps<"input">, "onChange" | "value"> & {
  onChange: (text: string) => void;
  value: string;
}) => (
  <input
    autoComplete="off"
    className={cn(
      "w-full min-w-0 bg-transparent type-display tabular-nums outline-none placeholder:text-muted-foreground/40",
      className,
    )}
    id="amount"
    inputMode="decimal"
    onChange={(event) => onChange(event.currentTarget.value)}
    placeholder="0"
    style={{ fontSize: `min(5rem, ${130 / Math.max(5, value.length)}cqw)` }}
    value={value}
    {...props}
  />
);
