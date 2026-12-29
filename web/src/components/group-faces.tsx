import { EntityAvatar } from "@/components/entity-avatar";
import { AvatarGroup } from "@/components/ui/avatar";
import type { GroupSummary } from "@/lib/store/hooks";

const MOST = 3;

/** Who else is in a group. A group with nobody else yet gets its own picture. */
export const GroupFaces = ({
  group,
  me,
  members,
}: Pick<GroupSummary, "group" | "me" | "members">) => {
  const others = [...members.values()].filter(({ id, leftAt }) => id !== me.id && leftAt === null);
  if (others.length === 0) return <EntityAvatar className="size-11" id={group.id} kind="group" />;
  return (
    <AvatarGroup className="*:data-[slot=avatar]:ring-card">
      {others.slice(0, MOST).map((member) => (
        <EntityAvatar
          className="size-11"
          id={member.userId ?? member.id}
          image={member.image}
          key={member.id}
        />
      ))}
    </AvatarGroup>
  );
};
