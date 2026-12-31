# Billicious

Split expenses with friends, with or without a connection. Free, open source, and yours to host on a free Cloudflare account.

- Groups and one-to-one tabs, split equally, by exact amount, percent, shares or item by item
- Works offline: read everything, add and change expenses, and they are sent when you reconnect. If someone changed the same expense first, you are asked instead of either version being lost
- Friends don't need an account. Add them by name, and an invite link lets them take their place later. Friends who have one can be invited by @username and answer inside the app
- Notifications for invites, expenses, comments and reminders, and a button to remind whoever owes you
- Pay by UPI from the app, and settle one friend across all your groups at once
- Comments on every expense, a history of what changed, and a way back for deleted expenses
- Photos of receipts and people, kept in your own R2 or S3 bucket
- Add an expense in one line: "Swiggy 450 with Sara". Type it, say it or scan the receipt. Hold the plus button to go straight to one of them. On Android, share a UPI screenshot or a bank message to the installed app
- Connect Claude, ChatGPT or another AI assistant to look up and add expenses. It can never edit or delete
- Any currency, refunds, repeating expenses, fewest payments to settle up
- 25 categories with 240 more inside them, picked from the name: "Swiggy dinner" gets Swiggy's logo. Groups can add their own
- See where the money goes, for a group and for yourself: months, pace, days, categories and who paid for what
- A usual split and a budget for each group, and a switch to mute it
- A view-only link for people without an account, and a picture that sums up the trip
- See where you are signed in and which apps are connected, and end any of them
- Import a Splitwise group, export to CSV

The Android app isn't here yet. The old Next.js app is on the [`legacy`](../../tree/legacy) branch.

## Host your own

See [docs/self-hosting.md](docs/self-hosting.md). It takes about ten minutes and fits in Cloudflare's free plan.

## Run it

Needs Bun 1.5+ and Node 22.18+.

```bash
cd web
bun install
printf 'BETTER_AUTH_SECRET=%s\nBETTER_AUTH_URL=http://localhost:3000\nGOOGLE_CLIENT_ID=\nGOOGLE_CLIENT_SECRET=\n' "$(openssl rand -hex 32)" > .dev.vars
bun run db:migrate:local
bun run dev
```

Google sign-in stays hidden until both Google values are set. Notifications and photos also need values of their own: see [docs/self-hosting.md](docs/self-hosting.md). Offline use needs a production build: `bun run build && bun run preview --port 3000`.

## AI and your privacy

Receipts and sentences are read without any AI account. A model makes the result better. In this order, the app uses:

1. **Your own server**, if you add one under Account: Ollama, LM Studio or anything else with an OpenAI-style API. Your browser talks to it directly.
2. **The model built into desktop Chrome**, once you have downloaded it under Account.
3. **Workers AI**, only if you switch on "Cloud AI". It gets the text and the names in the group, never the photo.
4. **Plain rules**, on your device.

The text on a photo is read on your device, unless your own server's model can look at photos. The result only fills in the form. Apart from that, the photo stays on your device unless you switch on "Keep the photo" or attach one to an expense. Then it goes to the bucket of whoever runs the site, and everyone in the group can see it. Details inside the photo, such as where it was taken, are removed first.

For now the reader knows Latin letters only.

## How it is built

`web/` is a TanStack Start app on Cloudflare Workers, with D1, Drizzle, Better Auth and shadcn/ui. TanStack DB keeps a copy in the browser and queues changes. One Durable Object per person tells their open apps to sync and sends their notifications. The API is plain JSON under `/api/v1`. `shared/split-cases.json` holds money cases that every app must get right.

## License

MIT. The receipt reader's models in `web/public/ocr/` are [PP-OCRv5](https://github.com/PaddlePaddle/PaddleOCR), under Apache 2.0. The icons are from [Phosphor](https://phosphoricons.com) (MIT) and [Simple Icons](https://simpleicons.org) (CC0). Logos belong to their owners, who have nothing to do with this project.
