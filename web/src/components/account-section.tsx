import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export const AccountSection = ({ children, title }: { children: ReactNode; title: string }) => (
  <section className="mt-9">
    <h2 className="mb-3 text-xl font-semibold tracking-tight">{title}</h2>
    {children}
  </section>
);

/** One passkey, device or app, with its button or note at the end. */
export const AccountRow = ({
  children,
  detail,
  icon: Glyph,
  title,
}: {
  children: ReactNode;
  detail?: string;
  icon: Icon;
  title: string;
}) => (
  <li className="flex min-h-18 items-center gap-4 py-2">
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full border">
      <Glyph className="size-5.5" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block font-semibold wrap-anywhere">{title}</span>
      {detail ? (
        <span className="block text-sm wrap-anywhere text-muted-foreground">{detail}</span>
      ) : null}
    </span>
    {children}
  </li>
);
