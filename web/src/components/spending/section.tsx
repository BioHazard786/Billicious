import type { ReactNode } from "react";

/** One question about the money, and the chart that answers it. */
export const Section = ({
  children,
  hint,
  title,
}: {
  children: ReactNode;
  hint?: string;
  title: string;
}) => (
  <section className="mt-10">
    <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
    {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
    <div className="mt-4">{children}</div>
  </section>
);
