import Waving from "@/components/cats/waving";

/** Goes into the lime button someone signed in with last time. Billi grows out of its edge. */
export const LastUsed = () => (
  <>
    <Waving className="absolute right-6 bottom-full size-16 text-forest [--fur:var(--primary)] group-hover/button:[--fur:color-mix(in_oklch,var(--primary),black_8%)]" />
    <span className="absolute -top-3 left-6 rounded-full bg-forest px-2.5 py-1 text-xs leading-none text-lime">
      Last used
    </span>
  </>
);
