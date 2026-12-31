import { eq, sql, type SQLWrapper } from "drizzle-orm";

import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { member } from "@/db/schema";

import { ApiError } from "@/api/http";

/**
 * The picture they put here themselves, or else the one from Google. Better Auth lets people put
 * any address in `image`, and that site would then see everyone who looks at them.
 */
export const pictureOf = (person: Record<"id" | "image" | "photo", SQLWrapper>) =>
  sql<string | null>`CASE
    WHEN ${person.photo} IS NOT NULL THEN '/api/v1/photos/' || ${person.id} || '/' || ${person.photo}
    WHEN ${person.image} LIKE 'https://lh3.googleusercontent.com/%' THEN ${person.image}
  END`;

/** A place someone has been asked to take and hasn't answered. They may have been in it before. */
export const isOpenInvite = sql`${member.invitedUserId} IS NOT NULL AND ${member.declinedAt} IS NULL
  AND (${member.leftAt} IS NULL OR ${member.userId} = ${member.invitedUserId})`;

/** Finds someone by their exact username. Never gives away an email address. */
export const findPerson = async (username: string) => {
  const [person] = await db
    .select({ id: user.id, image: pictureOf(user), name: user.name, username: user.username })
    .from(user)
    .where(eq(user.username, username.toLowerCase()));
  if (!person) throw new ApiError("not_found");
  return person;
};

export type Person = Awaited<ReturnType<typeof findPerson>>;
