import { cn } from "@/lib/utils";

/** How wide one letter is in `type-display`, in em. A bit too wide rather than too narrow. */
const widthOf = (letter: string) => {
  if (/\d/.test(letter)) return 0.57;
  if (/[\s.,’'-]/.test(letter)) return 0.28;
  return /[MW₩₪]/.test(letter) ? 1 : 0.7;
};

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
}) => {
  const width = [...children].reduce((sum, letter) => sum + widthOf(letter), 0);
  return (
    <span
      className={cn("block type-display whitespace-nowrap tabular-nums", className)}
      style={{ fontSize: `min(${size}rem, ${100 / width}cqw)` }}
    >
      {children}
    </span>
  );
};
