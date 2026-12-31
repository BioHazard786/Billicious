import { env, waitUntil } from "cloudflare:workers";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { user as person } from "@/db/auth-schema";
import { expense, group, member } from "@/db/schema";

import { r2Bucket, s3Bucket } from "@/api/bucket";
import { ApiError } from "@/api/http";
import { tellUsers } from "@/api/hub";

/** Without a bucket nobody can add photos, for people who host this without one. */
const bucket = env.PHOTOS
  ? r2Bucket(env.PHOTOS)
  : env.S3_ENDPOINT && env.S3_BUCKET && env.S3_KEY_ID && env.S3_SECRET
    ? s3Bucket({
        bucket: env.S3_BUCKET,
        endpoint: env.S3_ENDPOINT,
        keyId: env.S3_KEY_ID,
        region: env.S3_REGION || "us-east-1",
        secret: env.S3_SECRET,
      })
    : null;
export const hasPhotos = bucket !== null;

/** The app makes them far smaller. */
const MAX_PHOTO = 1024 * 1024;

const store = () => {
  if (!bucket) throw new ApiError("unavailable");
  return bucket;
};

const orUnavailable = (error: unknown): never => {
  console.error(error);
  throw new ApiError("unavailable");
};

const readPhoto = async (request: Request) => {
  // Always there for a photo, because the app knows its size.
  const size = Number(request.headers.get("content-length") ?? Infinity);
  if (size > MAX_PHOTO) throw new ApiError("invalid", "Too large");
  const bytes = await request.arrayBuffer();
  const [a, b, c] = new Uint8Array(bytes);
  if (a !== 0xff || b !== 0xd8 || c !== 0xff) throw new ApiError("invalid", "Not a JPEG");
  return bytes;
};

/** A photo never changes, a new one gets a new ID. So devices ask for each of them once. */
const serve = async (key: string) => {
  const body = await store().get(key).catch(orUnavailable);
  if (!body) throw new ApiError("not_found");
  return new Response(body, {
    headers: {
      "Cache-Control": "private, max-age=31536000, immutable",
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
    },
  });
};

/** After the answer. A file that stays behind takes space, but nobody can reach it. */
const forget = (key: string) => waitUntil(store().remove(key).catch(console.error));

/** IDs end up in the name of a file, so nothing else may get in there. */
const checkId = (...ids: string[]) => {
  if (!ids.every((id) => /^[\w-]{1,64}$/.test(id))) throw new ApiError("not_found");
};

const faceKey = (userId: string, photoId: string) => `people/${userId}/${photoId}`;
const receiptKey = (groupId: string, photoId: string) => `receipts/${groupId}/${photoId}`;

/** Puts a photo on someone's account, or takes it away without a request. */
export const changeFace = async (userId: string, request?: Request) => {
  const photo = request ? crypto.randomUUID() : null;
  if (request && photo) {
    await store()
      .put(faceKey(userId, photo), await readPhoto(request))
      .catch((error) => (error instanceof ApiError ? Promise.reject(error) : orUnavailable(error)));
  }
  const [before] = await db
    .select({ photo: person.photo })
    .from(person)
    .where(eq(person.id, userId));
  await db.update(person).set({ photo }).where(eq(person.id, userId));
  if (before?.photo) forget(faceKey(userId, before.photo));
  tellUsers([userId]);
  return { ok: true };
};

export const serveFace = (userId: string, photoId: string) => {
  checkId(userId, photoId);
  return serve(faceKey(userId, photoId));
};

const isIn = (groupId: string, userId: string) =>
  and(
    eq(group.id, groupId),
    isNull(group.deletedAt),
    eq(member.userId, userId),
    isNull(member.leftAt),
  );

/** Only for a photo that an expense already names, so nobody can fill the bucket with other things. */
export const saveReceipt = async (
  { groupId, photoId }: { groupId: string; photoId: string },
  userId: string,
  request: Request,
) => {
  const [found] = await db
    .select({ id: expense.id })
    .from(expense)
    .innerJoin(group, eq(group.id, expense.groupId))
    .innerJoin(member, eq(member.groupId, group.id))
    .where(and(isIn(groupId, userId), eq(expense.photo, z.uuid().safeParse(photoId).data ?? "")))
    .limit(1);
  if (!found) throw new ApiError("not_found");
  const bytes = await readPhoto(request);
  await store().put(receiptKey(groupId, photoId), bytes).catch(orUnavailable);
  return { ok: true };
};

export const serveReceipt = async (
  { groupId, photoId }: { groupId: string; photoId: string },
  userId: string,
) => {
  checkId(groupId, photoId);
  const [found] = await db
    .select({ id: group.id })
    .from(group)
    .innerJoin(member, eq(member.groupId, group.id))
    .where(isIn(groupId, userId));
  if (!found) throw new ApiError("not_found");
  return serve(receiptKey(groupId, photoId));
};

export const forgetReceipts = (groupId: string, photoIds: string[]) => {
  if (bucket) for (const photoId of photoIds) forget(receiptKey(groupId, photoId));
};
