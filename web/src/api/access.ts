import { and, desc, eq, gt } from "drizzle-orm";

import { db } from "@/db";
import { oauthAccessToken, oauthConsent, oauthRefreshToken, session } from "@/db/auth-schema";
import { auth } from "@/lib/auth";

import { hubOf } from "@/api/hub";

/** Every device and app that can reach this person's account. Tokens never leave the server. */
export const readAccess = async (userId: string, sessionId: string) => {
  const { adapter } = await auth.$context;
  const [sessions, consents] = await db.batch([
    // Better Auth's own list refuses sessions older than a day, and these last 400.
    db
      .select({ createdAt: session.createdAt, id: session.id, userAgent: session.userAgent })
      .from(session)
      .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
      .orderBy(desc(session.createdAt)),
    db
      .select({ clientId: oauthConsent.clientId, createdAt: oauthConsent.createdAt })
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, userId))
      .orderBy(desc(oauthConsent.createdAt)),
  ]);
  // Through the adapter, because Better Auth encodes the address list in its own way.
  const clients =
    consents.length > 0
      ? await adapter.findMany<{ clientId: string; name?: string; redirectUris: string[] }>({
          model: "oauthClient",
          where: [
            { field: "clientId", operator: "in", value: consents.map(({ clientId }) => clientId) },
          ],
        })
      : [];
  return {
    apps: consents.map(({ clientId, createdAt }) => {
      const client = clients.find((row) => row.clientId === clientId);
      // Apps on this computer can use an address without a host, so show all of it.
      const hosts = client?.redirectUris.map((uri) => new URL(uri).host || uri);
      return {
        clientId,
        name: client?.name ?? null,
        sendsTo: [...new Set(hosts)].join(", "),
        since: createdAt?.getTime() ?? null,
      };
    }),
    devices: sessions.map(({ createdAt, id, userAgent }) => ({
      current: id === sessionId,
      id,
      since: createdAt.getTime(),
      userAgent,
    })),
  };
};

export type Access = Awaited<ReturnType<typeof readAccess>>;

/** Ends one session, with its notifications and live connection. */
export const signOutDevice = async (userId: string, sessionId: string) => {
  const [row] = await db
    .select({ token: session.token })
    .from(session)
    .where(and(eq(session.id, sessionId), eq(session.userId, userId)));
  // Already gone is what was asked for.
  if (row) await (await auth.$context).internalAdapter.deleteSession(row.token);
  await hubOf(userId).forgetSession(sessionId);
};

/** Removes the tokens too: without only the approval, a new one would bring the old ones back. */
export const disconnectApp = async (userId: string, clientId: string) => {
  await db.batch([
    db
      .delete(oauthConsent)
      .where(and(eq(oauthConsent.clientId, clientId), eq(oauthConsent.userId, userId))),
    db
      .delete(oauthAccessToken)
      .where(and(eq(oauthAccessToken.clientId, clientId), eq(oauthAccessToken.userId, userId))),
    db
      .delete(oauthRefreshToken)
      .where(and(eq(oauthRefreshToken.clientId, clientId), eq(oauthRefreshToken.userId, userId))),
  ]);
};
