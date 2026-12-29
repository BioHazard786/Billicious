import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** From AtomLoader (MIT, atomloader.roothq.tech/r/grid-full-wave-loader), with Billi's face as its pattern. */
const MATRIX = ["1000001", "1100011", "1111111", "1011101", "1111111", "1110111", "0111110"];

/** For a page that has nothing to show yet. Inside a button, use `Spinner`. */
function Loader({ className }: { className?: string }) {
  return (
    <div
      aria-label="Loading"
      className={cn("dot-loader text-forest dark:text-lime", className)}
      role="status"
    >
      {MATRIX.flatMap((row, y) =>
        [...row].map((dot, x) => (
          <span
            data-active={dot === "1" || undefined}
            key={`${x}-${y}`}
            style={{ "--delay": `${(x + y) * 0.08}s` } as CSSProperties}
          />
        )),
      )}
    </div>
  );
}

export { Loader };
