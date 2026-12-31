<!-- intent-skills:start -->

## Skill Loading

Use the repository's installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task, from `web/`:

- Run `bunx --no-install --package @tanstack/intent intent list` to see available local skills.
- If a listed skill matches the task, run `bunx --no-install --package @tanstack/intent intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Multiple matches: prefer the most specific skill for the package or concern you are changing; load more only when the task spans several.

<!-- intent-skills:end -->

# Billicious

Offline-first expense splitting. The web app and its API live in `web/`. An Android app will join in `android/` and use the same API.

- Follow `DESIGN.md` for anything visible. Build it from the shadcn components in `web/src/components/ui/`, which already carry the look. Add a missing one with `bunx shadcn@latest add <name>` instead of writing your own.
- Keyboard shortcuts use TanStack Hotkeys and are listed in `web/src/components/shortcut.tsx`.
- Bun 1.5 installs, runs scripts, tests, lints, formats and type checks. Vite and `cf` must run on Node (>=22.18): never pass `--bun` to them, because `cloudflare.config.ts` cannot load on Bun.
- Before pushing, from `web/`: `bun run check`, `bun run lint`, `bun run fmt`, `bun test`, `bun run build`. After changing the API, also `bun run smoke` while `bun run dev` runs.
- Import our own files with `@/`, never with `./` or `../`. The linter checks it.
- Everything on screen comes from the local store in `web/src/lib/store/`. Change data through its `actions.ts`, never by calling the API from a screen.
- `/api/v1/ops` and `/api/v1/sync` are the contract with the Android app. Add fields, never change or remove them.
- Money is a whole number of minor units (paise, cents). Never a decimal.
- A refund is saved with its sides swapped, so balances need no special case. Use `swapRefund` to show or edit one, and `costOf` to add up spending.
- Read a category through `placeOf`, `lookOf` or `placeName` in `web/src/lib/categories.ts`, always with the group's own (`group.categories`). An expense saved without a subcategory gets it from its name there.
- Quick add (`web/src/lib/quick.ts`, with tests) reads text on the device while it is typed. It never asks a model, so nothing changes after someone has looked at it. What the next form starts with goes through `web/src/lib/start-with.ts`.
- After adding a category or icon, run `bun run icons`. It writes `web/public/categories.svg`; never edit that file.
- Charts are drawn with `web/src/components/chart.tsx`, and their numbers come from `web/src/lib/spending.ts`, which has tests.
- MCP tools (`web/src/api/mcp/`) write only through `applyOps`, so they follow the same rules as the app. They add, and never edit or delete.
- `/api/v1/view/$token` is the only data that opens without an account. Never add IDs, usernames, photos, notes, comments or UPI IDs to it.
- Three things are read from the API when opened, not from the store: an expense's history, a group's deleted expenses, and the devices and apps on Account. Keep it at those three, so phones stay light.
- `UserHub` (`web/src/api/hub.ts`) is one Durable Object per person. Tell people about a change through `tellUsers`. It syncs their open apps, or sends a notification when none is on screen.
- Photos go through `web/src/api/photos.ts`, which checks who may see them. Never hand out a bucket address. Only Google's photo host and our own may appear as someone's picture (`pictureOf`).
- Google sign-in, notifications and photos are optional. Without their secrets, `/api/v1/config` says so and the screens hide them.
- The app's API is plain JSON under `/api/v1`, not TanStack server functions, so Android can call it.
- The app runs on Cloudflare's free plan. Workers AI has no local version, so `bun run dev` answers 503 for cloud AI. To try it, log in with `bunx cf auth login` and run `CLOUD_AI=1 bun run dev`. Password hashing must stay on WebCrypto: scrypt exceeds its CPU limit.
