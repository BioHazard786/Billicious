import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { group, member } from "@/db/schema";

import { ApiError, type SessionUser } from "@/api/http";
import { hubOf } from "@/api/hub";

export const remindRequest = z.object({ memberId: z.uuid() });

/** Asks someone to settle up. It names no amount, because only their own app knows the latest one. */
export const remind = async (groupId: string, memberId: string, user: SessionUser) => {
  const rows = await db
    .select({ group, member })
    .from(member)
    .innerJoin(group, eq(group.id, member.groupId))
    .where(and(eq(member.groupId, groupId), isNull(member.leftAt), isNull(group.deletedAt)));
  const found = rows[0]?.group;
  const target = rows.find((row) => row.member.id === memberId)?.member;
  if (!found || !target || !rows.some((row) => row.member.userId === user.id)) {
    throw new ApiError("not_found");
  }
  if (target.userId === user.id) throw new ApiError("invalid", "You can’t remind yourself");
  // Without an account or a device there is nowhere to send it, so the app offers a message instead.
  if (!target.userId) return { sent: false };
  const result = await hubOf(target.userId).remind(`${groupId}:${user.id}`, {
    body: found.direct
      ? "Could you settle up? Tap to see what’s open."
      : `Could you settle up in ${found.name}? Tap to see what’s open.`,
    tag: `remind-${groupId}`,
    title: `${user.name} sent a reminder`,
    url: `/groups/${groupId}/settle`,
  });
  if (result === "again") throw new ApiError("reminded");
  return { sent: result === "sent" };
};
