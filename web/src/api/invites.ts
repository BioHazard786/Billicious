import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { group, member, type GroupRow, type MemberRow } from "@/db/schema";

import { ApiError, type SessionUser } from "@/api/http";
import { tellUsers } from "@/api/hub";
import { lockGroup, runBatch, withRetry } from "@/api/lock";
import { MAX_MEMBERS, NO_INVITE, isInvited } from "@/api/ops";
import { isOpenInvite } from "@/api/people";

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

/** Nobody has it, and it isn't being kept for someone else. */
const isFree = (place: MemberRow, userId: string) =>
  present(place) &&
  place.userId === null &&
  (place.invitedUserId === null || place.declinedAt !== null || place.invitedUserId === userId);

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
    places: active.filter((person) => isFree(person, userId)).map(({ id, name }) => ({ id, name })),
  };
};

export const joinRequest = z.object({
  /** The place to claim, or null to join as someone new. */
  memberId: z.uuid().nullable(),
});

/** Puts someone in the group: back in their old place, in the one they picked, or in a new one. */
const enter = async (
  found: GroupRow,
  members: MemberRow[],
  memberId: string | null,
  user: SessionUser,
) => {
  const mine = members.find((person) => person.userId === user.id);
  if (mine && present(mine)) return;

  const isFull = members.filter(present).length >= (found.direct ? 2 : MAX_MEMBERS);
  const place = members.find((person) => person.id === memberId);
  if (!mine && memberId && !(place && isFree(place, user.id))) {
    throw new ApiError("conflict", "Someone already claimed this place");
  }
  if ((mine || !place) && isFull) throw new ApiError("invalid", "This group is full");
  await runBatch(
    lockGroup(found.id, found.seq),
    mine
      ? // Coming back after leaving keeps their history in one place.
        db.update(member).set({ leftAt: null }).where(eq(member.id, mine.id))
      : place
        ? db
            .update(member)
            .set({ ...NO_INVITE, name: user.name, userId: user.id })
            .where(eq(member.id, place.id))
        : db.insert(member).values({
            groupId: found.id,
            id: crypto.randomUUID(),
            name: user.name,
            userId: user.id,
          }),
    // However they came in, there is nothing left to answer.
    db
      .update(member)
      .set(NO_INVITE)
      .where(and(eq(member.groupId, found.id), eq(member.invitedUserId, user.id))),
  );
};

/** Everyone's app syncs. Whoever sent the invite also hears that it worked. */
const tell = (found: GroupRow, members: MemberRow[], user: SessionUser, joined: boolean) => {
  const inviter = members.find((person) => isInvited(person, user.id))?.invitedBy;
  const notice = {
    body: found.direct ? "You can split bills together now." : `${user.name} joined.`,
    tag: found.id,
    title: found.direct ? `${user.name} said yes` : found.name,
    url: `/groups/${found.id}`,
  };
  tellUsers(
    [...members.map((person) => person.userId), user.id],
    inviter && joined ? new Map([[inviter, notice]]) : undefined,
  );
};

export const join = async (token: string, memberId: string | null, user: SessionUser) => {
  const { group: found, members } = await withRetry(async () => {
    const opened = await open(token);
    const kept = opened.members.find((person) => isInvited(person, user.id));
    await enter(opened.group, opened.members, memberId ?? kept?.id ?? null, user);
    return opened;
  });
  tell(found, members, user, true);
  return { groupId: found.id };
};

export const answerRequest = z.object({ accept: z.boolean() });

/** Says yes or no to an invite made inside the app. */
export const answer = async (memberId: string, accept: boolean, user: SessionUser) => {
  const { group: found, members } = await withRetry(async () => {
    const [asked] = await db
      .select({ group })
      .from(member)
      .innerJoin(group, eq(group.id, member.groupId))
      .where(
        and(
          eq(member.id, memberId),
          eq(member.invitedUserId, user.id),
          isOpenInvite,
          isNull(group.deletedAt),
        ),
      );
    if (!asked) throw new ApiError("not_found");
    const people = await db.select().from(member).where(eq(member.groupId, asked.group.id));
    if (accept) await enter(asked.group, people, memberId, user);
    else {
      await runBatch(
        lockGroup(asked.group.id, asked.group.seq),
        db.update(member).set({ declinedAt: Date.now() }).where(eq(member.id, memberId)),
      );
    }
    return { group: asked.group, members: people };
  });
  tell(found, members, user, accept);
  return { groupId: found.id };
};
