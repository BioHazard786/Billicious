import { bindings, defineConfig, exports, triggers } from "cf/config";

import pkg from "./package.json" with { type: "json" };
import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "billicious",
    domains: ["billicious.zaidbox.com"],
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/_serverFn/*", "/.well-known/*"],
    },
    // Invite tokens and signed requests from apps do not belong in logs.
    observability: { enabled: true, redactQueryString: true },
    exports: { UserHub: exports.durableObject({ storage: "sqlite" }) },
    // Adds repeating expenses. Hourly, so one free run never has too many to add.
    triggers: [triggers.scheduled({ schedule: "5 * * * *" })],
    env: {
      // The ID lives in package.json, shared with the db:migrate scripts.
      DB: bindings.d1({ id: pkg.config.d1, name: "billicious" }),
      AI: bindings.ai(),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      // Leave both empty to hide the Google button.
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      // Leave both empty to go without notifications. `bun run push:keys` makes a pair.
      VAPID_PUBLIC_KEY: bindings.secret(),
      VAPID_PRIVATE_KEY: bindings.secret(),
      // Photos go to R2, or else to any bucket that speaks S3. Leave out both to go without them.
      ...(pkg.config.r2 ? { PHOTOS: bindings.r2({ name: pkg.config.r2 }) } : {}),
      S3_ENDPOINT: bindings.secret(),
      S3_REGION: bindings.secret(),
      S3_BUCKET: bindings.secret(),
      S3_KEY_ID: bindings.secret(),
      S3_SECRET: bindings.secret(),
    },
  },
});
