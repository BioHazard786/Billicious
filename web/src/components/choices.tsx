import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** One of a few options, as pills. Real radio buttons underneath, so the keyboard works as expected. */
export const Segments = <T extends string>({
  label,
  name,
  onChange,
  options,
  value,
}: {
  label: string;
  name: string;
  onChange: (value: T) => void;
  options: { label: string; value: T }[];
  value: T;
}) => (
  <fieldset className="flex rounded-full bg-muted p-1">
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label
        className="flex h-9 flex-1 items-center justify-center rounded-full px-1 text-center text-sm font-medium text-muted-foreground has-checked:bg-background has-checked:font-semibold has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring dark:has-checked:bg-accent"
        key={option.value}
      >
        <input
          checked={value === option.value}
          className="sr-only"
          name={name}
          onChange={() => onChange(option.value)}
          type="radio"
          value={option.value}
        />
        {option.label}
      </label>
    ))}
  </fieldset>
);

/** Something to switch on or off, such as a person sharing an item. */
export const ToggleChip = ({
  checked,
  children,
  className,
  onChange,
}: {
  checked: boolean;
  children: ReactNode;
  className?: string;
  onChange: (checked: boolean) => void;
}) => (
  <label
    className={cn(
      "flex h-9 max-w-full items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-medium text-muted-foreground not-has-checked:[&_[data-slot=avatar]]:opacity-40 has-checked:border-forest has-checked:bg-secondary has-checked:font-semibold has-checked:text-secondary-foreground dark:has-checked:border-lime has-focus-visible:ring-2 has-focus-visible:ring-ring",
      className,
    )}
  >
    <input
      checked={checked}
      className="sr-only"
      onChange={(event) => onChange(event.currentTarget.checked)}
      type="checkbox"
    />
    {children}
  </label>
);
