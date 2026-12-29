import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** One of a few options, as pills. */
export const Segments = <T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: T) => void;
  options: { label: string; value: T }[];
  value: T;
}) => (
  <ToggleGroup
    aria-label={label}
    className="w-full rounded-full bg-muted p-1"
    onValueChange={([next]) => {
      // Pressing the chosen one again would leave nothing chosen.
      if (next) onChange(next as T);
    }}
    spacing={0.5}
    value={[value]}
  >
    {options.map((option) => (
      <ToggleGroupItem
        className="min-w-0 flex-1 px-1 text-muted-foreground aria-pressed:bg-background aria-pressed:font-semibold aria-pressed:text-foreground dark:aria-pressed:bg-accent"
        key={option.value}
        value={option.value}
      >
        {option.label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
