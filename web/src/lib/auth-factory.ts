import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, username } from "better-auth/plugins";
import { z } from "zod";

// Relative, because the auth CLI cannot resolve "@/".
import * as authSchema from "../db/auth-schema";
import type { Db } from "@/db/client";

import { isUpiId } from "./upi";
import { USERNAME_MAX } from "./username";
import { googleUserInfo } from "./google-photo";
import { hashPassword, verifyPassword } from "./password-hash";

interface AuthConfig {
  baseURL: string;
  db: Db;
  extraPlugins?: Parameters<typeof betterAuth>[0]["plugins"];
  google?: { clientId: string; clientSecret: string };
  secret: string;
}

const DAY = 60 * 60 * 24;

export const createAuth = (config: AuthConfig) =>
  betterAuth({
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    baseURL: config.baseURL,
    database: drizzleAdapter(config.db, { provider: "sqlite", schema: authSchema }),
    // Usernames are for being found, not for signing in.
    disabledPaths: ["/sign-in/username", "/is-username-available"],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    plugins: [
      passkey({
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        origin: new URL(config.baseURL).origin,
        rpID: new URL(config.baseURL).hostname,
        rpName: "Billicious",
      }),
      // The Android app sends its session as a bearer token instead of a cookie.
      bearer(),
      username({ displayUsername: false, maxUsernameLength: USERNAME_MAX }),
      ...(config.extraPlugins ?? []),
    ],
    // Off by default on Workers, which never set NODE_ENV. Without it, passwords can be guessed freely.
    rateLimit: { enabled: true, storage: "database" },
    secret: config.secret,
    // 400 days is the longest browsers keep a cookie; each day of use renews it.
    session: { expiresIn: DAY * 400, updateAge: DAY },
    socialProviders: config.google
      ? {
          google: {
            ...config.google,
            getUserInfo: googleUserInfo(config.google),
            // A new name or picture at Google arrives with the next sign-in.
            overrideUserInfoOnSignIn: true,
          },
        }
      : {},
    user: {
      additionalFields: {
        /** The picture they put here themselves. Its own field, because Google rewrites `image`. */
        photo: { input: false, required: false, type: "string" },
        /** Where friends in India can pay this person. Null when they haven't said. */
        upiId: {
          required: false,
          type: "string",
          validator: {
            input: z.string().refine(isUpiId, "That isn’t a UPI ID").nullable(),
          },
        },
      },
    },
  });
