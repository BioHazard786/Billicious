import { mcp } from "@better-auth/mcp";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, jwt, lastLoginMethod, username } from "better-auth/plugins";
import { z } from "zod";

// Relative, because the auth CLI cannot resolve "@/".
import * as authSchema from "@/db/auth-schema";
import type { Db } from "@/db/client";

import { isUpiId } from "@/lib/upi";
import { USERNAME_MAX } from "@/lib/username";
import { googleUserInfo } from "@/lib/google-photo";
import { hashPassword, verifyPassword } from "@/lib/password-hash";
import { allowRedirectUri } from "@/lib/redirect-uri";

interface AuthConfig {
  baseURL: string;
  db: Db;
  extraPlugins?: Parameters<typeof betterAuth>[0]["plugins"];
  google?: { clientId: string; clientSecret: string };
  secret: string;
}

const DAY = 60 * 60 * 24;
/** 400 days is the longest browsers keep a cookie. */
const LONGEST = DAY * 400;

/** The address AI assistants connect to. Their access tokens are only valid for it. */
export const mcpUrl = (baseURL: string) => `${baseURL}/api/mcp`;

export const createAuth = (config: AuthConfig) =>
  betterAuth({
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    baseURL: config.baseURL,
    database: drizzleAdapter(config.db, { provider: "sqlite", schema: authSchema }),
    disabledPaths: [
      // Usernames are for being found, not for signing in.
      "/sign-in/username",
      "/is-username-available",
      // Would hand out session tokens signed with the same key as the assistants' access tokens.
      "/token",
    ],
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
      // Only a cookie with "email", "google" or "passkey" in it, for the sign-in page.
      lastLoginMethod({ maxAge: LONGEST }),
      jwt({ disableSettingJwtHeader: true }),
      // Lets Claude, ChatGPT and others register themselves. They get nothing until someone signs in
      // and approves them on the consent page, and then only what that person can see.
      mcp({
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        consentPage: "/consent",
        loginPage: "/login",
        resource: mcpUrl(config.baseURL),
        scopes: ["expenses", "offline_access"],
        validateRedirectUri: allowRedirectUri,
      }),
      ...(config.extraPlugins ?? []),
    ],
    // Off by default on Workers, which never set NODE_ENV. Without it, passwords can be guessed freely.
    rateLimit: { enabled: true, storage: "database" },
    secret: config.secret,
    // Each day of use renews it.
    session: { expiresIn: LONGEST, updateAge: DAY },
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
