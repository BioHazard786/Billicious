# Billicious

Split expenses with friends, with or without a connection. Free, open source, and yours to host on a free Cloudflare account.

**This is a rewrite in progress.** So far there is sign-in and the design. The old Next.js app is on the [`legacy`](../../tree/legacy) branch.

TanStack Start, Better Auth, shadcn/ui, Drizzle and D1 on Cloudflare Workers.

## Run it

Needs Bun 1.5+ and Node 22.18+.

```bash
cd web
bun install
printf 'BETTER_AUTH_SECRET=%s\nBETTER_AUTH_URL=http://localhost:3000\nGOOGLE_CLIENT_ID=\nGOOGLE_CLIENT_SECRET=\n' "$(openssl rand -hex 32)" > .dev.vars
bun run db:migrate:local
bun run dev
```

Google sign-in stays hidden until both Google values are set. `/preview` shows the group screen with sample data.

## License

MIT
