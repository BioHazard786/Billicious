import { bindings, defineConfig } from "cf/config";

import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  worker: {
    name: "billicious",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "@tanstack/react-start/server-entry",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/_serverFn/*"],
    },
    // Invite links carry secret tokens, which do not belong in logs.
    observability: { enabled: true, redactQueryString: true },
    env: {
      // The ID lives in package.json, shared with the db:migrate scripts.
      DB: bindings.d1({ id: pkg.config.d1, name: "billicious" }),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      // Leave both empty to hide the Google button.
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
    },
  },
});
