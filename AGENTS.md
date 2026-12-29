# Billicious

Offline-first expense splitting. The web app and its API live in `web/`. An Android app will join in `android/` and use the same API.

- Follow `DESIGN.md` for anything visible.
- Bun 1.5 installs, runs scripts, tests, lints, formats and type checks. Vite and `cf` must run on Node (>=22.18): never pass `--bun` to them, because `cloudflare.config.ts` cannot load on Bun.
- Before pushing, from `web/`: `bun run check`, `bun run lint`, `bun run fmt`, `bun test`, `bun run build`. After changing the API, also `bun run smoke` while `bun run dev` runs.
- Money is a whole number of minor units (paise, cents). Never a decimal.
- The app's API is plain JSON under `/api/v1`, not TanStack server functions, so Android can call it.
- The app runs on Cloudflare's free plan. Password hashing must stay on WebCrypto: scrypt exceeds its CPU limit.
