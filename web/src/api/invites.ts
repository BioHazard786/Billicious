import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { group, member } from "@/db/schema";

import { ApiError, type SessionUser } from "./http";
import { pingUsers } from "./hub";
import { lockGroup, runBatch, withRetry } from "./lock";
import { MAX_MEMBERS } from "./ops";

const open = async (token: string) => {
  const [found] = await db
    .select()
    .from(group)
    .where(and(eq(group.inviteToken, token), isNull(group.deletedAt)));
  if (!found) throw new ApiError("not_found");
  const members = await db.select().from(member).where(eq(member.groupId, found.id));
  return { group: found, members };
};

const present = (person: { leftAt: number | null }) => person.leftAt === null;

export const readInvite = async (token: string, userId: string) => {
  const { group: found, members } = await open(token);
  const active = members.filter(present);
  return {
    direct: found.direct,
    groupId: found.id,
    joined: active.some((person) => person.userId === userId),
    memberCount: active.length,
    name: found.name,
    /** Places added by name that nobody has claimed yet. */
    places: active.filter((person) => person.userId === null).map(({ id, name }) => ({ id, name })),
  };
};

export const joinRequest = z.object({
  /** The place to claim, or null to join as someone new. */
  memberId: z.uuid().nullable(),
});

export const join = async (token: string, memberId: string | null, user: SessionUser) => {
  const result = await withRetry(async () => {
    const { group: found, members } = await open(token);
    const mine = members.find((person) => person.userId === user.id);
    const answer = { groupId: found.id, userIds: members.map((person) => person.userId) };
    if (mine && present(mine)) return answer;

    const lock = lockGroup(found.id, found.seq);
    const isFull = members.filter(present).length >= (found.direct ? 2 : MAX_MEMBERS);
    if (mine) {
      // Coming back after leaving keeps their history in one place.
      if (isFull) throw new ApiError("invalid", "This group is full");
      await runBatch(lock, db.update(member).set({ leftAt: null }).where(eq(member.id, mine.id)));
    } else if (memberId) {
      const place = members.find((person) => person.id === memberId);
      if (!place || !present(place) || place.userId) {
        throw new ApiError("conflict", "Someone already claimed this place");
      }
      await runBatch(
        lock,
        db.update(member).set({ name: user.name, userId: user.id }).where(eq(member.id, memberId)),
      );
    } else {
      if (isFull) throw new ApiError("invalid", "This group is full");
      await runBatch(
        lock,
        db.insert(member).values({
          groupId: found.id,
          id: crypto.randomUUID(),
          name: user.name,
          userId: user.id,
        }),
      );
    }
    return answer;
  });
  pingUsers([...result.userIds, user.id]);
  return { groupId: result.groupId };
};
