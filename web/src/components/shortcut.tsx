import { useFormatForDisplay } from "@tanstack/react-hotkeys";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

/** Single keys work on the tab screens, and never while typing. */
export const SHORTCUTS = {
  add: "N",
  save: "Mod+Enter",
  search: "Mod+K",
  settle: "S",
} as const;

/** Shows a shortcut where there is likely a keyboard. Put `aria-keyshortcuts` on the button itself. */
export const Shortcut = ({
  className,
  name,
}: {
  className?: string;
  name: keyof typeof SHORTCUTS;
}) => {
  const format = useFormatForDisplay();
  return (
    <Kbd aria-hidden="true" className={cn("hidden pointer-fine:inline-flex", className)}>
      {format(SHORTCUTS[name])}
    </Kbd>
  );
};
