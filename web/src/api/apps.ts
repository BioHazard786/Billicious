import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { and, lt, notExists, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { oauthClient, oauthConsent } from "@/db/auth-schema";
import { auth } from "@/lib/auth";

import { ApiError } from "@/api/http";

const DAY_MS = 24 * 60 * 60 * 1000;

export const consentRequest = z.object({ query: z.string().max(10_000) });

/** Which app is asking, read only from the signed part of the address so it can't be faked. */
export const readConsent = async (search: string, headers: Headers) => {
  const params = new URLSearchParams(search);
  const signed = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
  const query = new URLSearchParams([...params].filter(([key]) => signed.has(key)));
  const { secret } = await auth.$context;
  const clientId = query.get("client_id");
  const redirectUri = query.get("redirect_uri");
  if (!clientId || !redirectUri || !(await verifyOAuthQueryParams(query.toString(), secret))) {
    throw new ApiError("not_found", "This request has expired");
  }
  const client = await auth.api.getOAuthClientPublic({ headers, query: { client_id: clientId } });
  return {
    name: client.client_name ?? null,
    // Apps on this computer can use an address without a host, so show all of it.
    sendsTo: new URL(redirectUri).host || redirectUri,
  };
};

export type ConsentAsked = Awaited<ReturnType<typeof readConsent>>;

/** Any app may register itself, so the ones nobody approved are cleared away after a day. */
export const forgetUnusedApps = () =>
  db
    .delete(oauthClient)
    .where(
      and(
        lt(oauthClient.createdAt, new Date(Date.now() - DAY_MS)),
        notExists(
          db
            .select({ id: oauthConsent.id })
            .from(oauthConsent)
            .where(eq(oauthConsent.clientId, oauthClient.clientId)),
        ),
      ),
    );
