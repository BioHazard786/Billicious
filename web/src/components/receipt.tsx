import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Paper with a torn edge, for one bill or one payment. Not for balances or settings. */
export const Receipt = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("torn rounded-t-[2rem] bg-card px-5 pt-5", className)}>{children}</div>
);

/** Makes a `NativeSelect` or a date `Input` read as the answer on a line. */
export const lineSelect =
  "w-auto min-w-0 [&>select]:field-sizing-content [&>select]:h-11 [&>select]:max-w-full [&>select]:border-transparent [&>select]:bg-transparent! [&>select]:pr-8 [&>select]:pl-3 [&>select]:font-semibold [&>select]:text-ellipsis [&>svg]:right-2.5";
export const lineInput = "h-11 w-auto border-transparent bg-transparent! pr-2 pl-3 font-semibold";

/** A line of a receipt: what it is on the left, the answer on the right. */
export const ReceiptLine = ({
  children,
  htmlFor,
  label,
}: {
  children: ReactNode;
  htmlFor?: string;
  label: string;
}) => {
  const Label = htmlFor ? "label" : "span";
  return (
    <div className="flex min-h-13 items-center justify-between gap-3 border-t border-dashed border-input/60">
      <Label className="shrink-0 text-muted-foreground" htmlFor={htmlFor}>
        {label}
      </Label>
      {children}
    </div>
  );
};

/** A receipt on a lime page with Billi sitting on it: signing in, being invited, having paid. */
export const ReceiptWithCat = ({
  cat: Cat,
  children,
  className,
}: {
  cat: ComponentType<{ className?: string }>;
  children: ReactNode;
  className?: string;
}) => (
  <div className={cn("relative w-full max-w-md", className)}>
    <Cat className="absolute right-6 bottom-full h-32 text-forest sm:h-44" />
    <Receipt className="bg-background px-6 pt-8 text-foreground sm:px-8">{children}</Receipt>
  </div>
);
