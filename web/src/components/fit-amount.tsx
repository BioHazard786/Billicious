import { cn } from "@/lib/utils";

/** A big amount that shrinks to stay on one line. It needs an `@container` around it. */
export const FitAmount = ({
  children,
  className,
  size,
}: {
  children: string;
  className?: string;
  /** The largest it gets, in rem. */
  size: number;
}) => (
  <span
    className={cn("block type-display whitespace-nowrap tabular-nums", className)}
    style={{ fontSize: `min(${size}rem, ${150 / children.length}cqw)` }}
  >
    {children}
  </span>
);
