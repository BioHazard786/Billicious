import BoringAvatar from "boring-avatars";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const COLORS = ["#ffc091", "#a9bbf5", "#9fdcd0", "#f0b6da", "#f5d565"];

/** A photo when there is one, otherwise a generated avatar: beams for people, marble tiles for groups. */
export const EntityAvatar = ({
  className,
  id,
  image,
  kind = "user",
}: {
  className?: string;
  /** The avatar is drawn from this, not the name: namesakes differ, and renaming changes nothing. */
  id: string;
  image?: string | null;
  kind?: "group" | "user";
}) => (
  <Avatar className={cn(kind === "group" && "rounded-[28%] after:rounded-[28%]", className)}>
    {image ? (
      <AvatarImage
        alt=""
        className={cn(kind === "group" && "rounded-[28%]")}
        referrerPolicy="no-referrer"
        src={image}
      />
    ) : null}
    <AvatarFallback className={cn("overflow-hidden", kind === "group" && "rounded-[28%]")}>
      <BoringAvatar
        // Beats the svg sizing rules of buttons and menus.
        className="size-full!"
        colors={COLORS}
        name={id}
        square={kind === "group"}
        title={false}
        variant={kind === "group" ? "marble" : "beam"}
      />
    </AvatarFallback>
  </Avatar>
);
