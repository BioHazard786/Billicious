import { Database } from "bun:sqlite";
import { afterEach, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sqlite";

import { user } from "@/db/auth-schema";
import type { Db } from "@/db/client";

import { createAuth } from "@/lib/auth-factory";

const BASE = "http://localhost:3000";
const PICTURE = "https://lh3.googleusercontent.com/a/new";

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const ID_TOKEN = [
  encode({ alg: "RS256" }),
  encode({
    email: "g@x.com",
    email_verified: true,
    name: "New name",
    picture: PICTURE,
    sub: "google-1",
  }),
  "signature",
].join(".");

const photos = (isDefault?: boolean) =>
  Response.json({ photos: [{ default: isDefault, metadata: { primary: true }, url: PICTURE }] });

const makeDb = () => {
  const sqlite = new Database(":memory:");
  const dir = `${import.meta.dir}/../../drizzle`;
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .toSorted()) {
    sqlite.run(readFileSync(`${dir}/${file}`, "utf8"));
  }
  return drizzle(sqlite);
};

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Runs the real sign-in twice for someone who is already here. Only Google itself is faked. */
const signIn = async (people: () => Promise<Response>) => {
  const db = makeDb();
  db.insert(user)
    .values({
      email: "g@x.com",
      emailVerified: true,
      id: "u",
      image: "https://lh3.googleusercontent.com/a/old",
      name: "Old name",
      photo: "uploaded",
    })
    .run();
  const asked: string[] = [];
  globalThis.fetch = mock((input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    asked.push(url.hostname);
    return url.hostname === "people.googleapis.com"
      ? people()
      : Promise.resolve(
          Response.json({
            access_token: "access",
            expires_in: 3600,
            id_token: ID_TOKEN,
            token_type: "Bearer",
          }),
        );
  }) as unknown as typeof fetch;
  const auth = createAuth({
    baseURL: BASE,
    // The same queries, on Bun's SQLite instead of D1.
    db: db as unknown as Db,
    google: { clientId: "id", clientSecret: "secret" },
    secret: "x".repeat(32),
  });
  // The first sign-in links the account; the photo refreshes from the second on.
  for (const _ of ["link", "refresh"]) {
    // eslint-disable-next-line no-await-in-loop
    const start = await auth.api.signInSocial({
      asResponse: true,
      body: { callbackURL: "/", provider: "google" },
    });
    // eslint-disable-next-line no-await-in-loop
    const { url } = await start.json<{ url: string }>();
    const state = new URL(url).searchParams.get("state");
    const cookie = start.headers
      .getSetCookie()
      .map((one) => one.split(";")[0])
      .join("; ");
    // eslint-disable-next-line no-await-in-loop
    const done = await auth.handler(
      new Request(`${BASE}/api/auth/callback/google?code=c&state=${state}`, {
        headers: { cookie },
      }),
    );
    expect(done.headers.get("location")).not.toContain("error");
    expect(done.headers.getSetCookie().join(",")).toContain("session_token");
  }
  expect(asked).toContain("people.googleapis.com");
  return db.select().from(user).where(eq(user.id, "u")).get();
};

test("a picture and name from Google arrive, and an uploaded photo survives that", async () => {
  expect(await signIn(async () => photos())).toMatchObject({
    image: PICTURE,
    name: "New name",
    photo: "uploaded",
  });
});

test("a letter that Google made up is no picture", async () => {
  expect((await signIn(async () => photos(true)))?.image).toBe("");
});

test("signing in works without Google’s People API", async () => {
  const off = await signIn(async () => Response.json({ error: {} }, { status: 403 }));
  expect(off?.image).toBe(PICTURE);
  const unreachable = await signIn(() => Promise.reject(new TypeError("network")));
  expect(unreachable?.image).toBe(PICTURE);
});
