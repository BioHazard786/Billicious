import type { ComponentType } from "react";

import { cn } from "@/lib/utils";

/** A cat growing out of the top edge of a `tone` block: the same paint, also while it is hovered. */
export const CardCat = ({
  cat: Cat,
  className,
}: {
  cat: ComponentType<{ className?: string }>;
  className?: string;
}) => (
  <Cat
    className={cn(
      "pointer-events-none absolute right-5 bottom-full [--fur:var(--surface)] group-hover/item:[--fur:color-mix(in_oklab,var(--surface),currentColor_8%)] *:transition-colors *:duration-100",
      className,
    )}
  />
);
