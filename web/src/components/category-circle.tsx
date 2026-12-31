import { HandCoinsIcon } from "@phosphor-icons/react";

import { inkOn, type Look } from "@/lib/categories";
import { cn } from "@/lib/utils";

/** One of the drawings in `public/categories.svg`, in the text color. */
export const CategoryIcon = ({ className, name }: { className?: string; name: string }) => (
  <svg aria-hidden="true" className={cn("fill-current", className)}>
    <use href={`/categories.svg#${name}`} />
  </svg>
);

/** The icon or logo of a category, or the first letter of a brand whose logo we don't have. */
export const CategoryCircle = ({
  className,
  look,
  payment,
}: {
  className?: string;
  look: Look;
  payment?: boolean;
}) => (
  <span
    className={cn(
      "@container flex size-12 shrink-0 items-center justify-center rounded-full text-forest [&_svg]:size-1/2",
      payment && "bg-lime",
      className,
    )}
    style={payment ? undefined : { backgroundColor: look.color, color: inkOn(look.color) }}
  >
    {payment ? (
      <HandCoinsIcon />
    ) : look.icon ? (
      <CategoryIcon name={look.icon} />
    ) : (
      <span aria-hidden="true" className="text-[50cqi] leading-none font-bold">
        {look.label.slice(0, 1)}
      </span>
    )}
  </span>
);
