import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env } from "cloudflare:workers";

import { db } from "@/db";

import { createAuth } from "@/lib/auth-factory";

export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = createAuth({
  baseURL: env.BETTER_AUTH_URL,
  db,
  // tanstackStartCookies must stay last in the plugin list.
  extraPlugins: [tanstackStartCookies()],
  google: googleEnabled
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined,
  secret: env.BETTER_AUTH_SECRET,
});

// Finish starting up while this file loads. Workers drop work left over from an earlier request,
// so a request that loads this file but never signs anyone in would break login for later ones.
await auth.$context;
