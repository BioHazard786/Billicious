import type { VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Looks like a button and opens the camera or the photo library. */
export const PhotoButton = ({
  children,
  className,
  onPick,
  ...look
}: VariantProps<typeof buttonVariants> & {
  children: ReactNode;
  className?: string;
  onPick: (file: File) => void;
}) => (
  <label
    className={cn(
      buttonVariants({ variant: "secondary", ...look }),
      "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
      className,
    )}
  >
    {children}
    <input
      accept="image/*"
      className="sr-only"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        // Lets the same photo be picked again.
        event.currentTarget.value = "";
        if (file) onPick(file);
      }}
      type="file"
    />
  </label>
);
