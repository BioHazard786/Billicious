import { CaretRightIcon, type Icon } from "@phosphor-icons/react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Goes on the link or button around an `ActionRow`. Its list needs `-mx-2` to line up with the page. */
export const actionRow = cn(
  buttonVariants({ variant: "ghost" }),
  "h-auto w-full justify-start gap-4 rounded-2xl px-2 py-3 text-left whitespace-normal",
);

/** One thing to do or open: an icon, what it is, and what it means. */
export const ActionRow = ({
  description,
  icon: Glyph,
  title,
}: {
  description?: string;
  icon: Icon;
  title: string;
}) => (
  <>
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full border">
      <Glyph className="size-5.5" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-base">{title}</span>
      {description ? (
        <span className="block font-normal text-muted-foreground">{description}</span>
      ) : null}
    </span>
    <CaretRightIcon className="size-4 text-muted-foreground" weight="bold" />
  </>
);
