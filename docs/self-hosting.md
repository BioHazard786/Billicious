# Host your own Billicious

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up), Bun 1.5+ and Node 22.18+.

## 1. Choose the address

Use a domain on your Cloudflare account, or the free `billicious.<your-subdomain>.workers.dev`. The dashboard shows your subdomain under Workers & Pages.

Passkeys only work on the address they were made for, so decide now rather than later. `web/cloudflare.config.ts` holds the address of the original site under `domains`. Put yours there, such as `domains: ["split.example.com"],`, or delete the line for the free address.

## 2. Make the database

```bash
git clone https://github.com/BioHazard786/Billicious
cd Billicious/web
bun install
bunx cf auth login
bunx cf d1 create --name billicious
```

Put the ID it prints in `web/package.json`, under `config.d1`, in place of the one that is there. Then create the tables:

```bash
bun run db:migrate:remote
```

## 3. Set the secrets

Put these in `web/.env.production.local`, which git ignores. Keep every line, even the ones you leave empty. The secret is the output of `openssl rand -hex 32`. The address has no slash at the end.

```bash
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=https://split.example.com
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
S3_ENDPOINT=
S3_REGION=
S3_BUCKET=
S3_KEY_ID=
S3_SECRET=
```

Only the first two are needed. The rest switch on extras, and what you leave empty stays hidden in the app.

### Google sign-in

Make an OAuth client in the [Google Cloud console](https://console.cloud.google.com/apis/credentials) with the redirect address `https://split.example.com/api/auth/callback/google`.

People's Google photos come along. Google also hands out plain letters as photos. To show our own avatars instead, enable the [People API](https://console.cloud.google.com/apis/library/people.googleapis.com) in the same project. Sign-in works without it.

### Notifications

Run `bun run push:keys` and copy the two lines it prints. Do this once: with new keys, everyone has to switch notifications on again.

On an iPhone, notifications only work after adding the app to the home screen. The app explains this.

### Photos

Photos of people and receipts need a bucket. Keep it private: the app checks who may see a photo and passes it on. Choose one of these.

**Cloudflare R2.** Switch on R2 in the dashboard, then make a bucket:

```bash
bunx cf r2 buckets create --name billicious-photos
```

Put its name in `web/package.json`, under `config.r2`, and leave the `S3_` lines empty.

**Any bucket that speaks S3**, such as Oracle, Backblaze, MinIO or AWS. Leave `config.r2` empty and fill in the `S3_` lines. The endpoint is the address without the bucket's name.

For Oracle Cloud:

1. Make a private bucket under Storage > Buckets. Its page shows your namespace.
2. Open your profile menu > User settings > Customer secret keys, and generate a key. Copy the secret right away, because it is shown only once. The access key is in the list afterwards.
3. Fill in the lines. The region is its identifier, such as `ap-mumbai-1`.

```bash
S3_ENDPOINT=https://<namespace>.compat.objectstorage.<region>.oci.customer-oci.com
S3_REGION=<region>
S3_BUCKET=<bucket>
S3_KEY_ID=<access key>
S3_SECRET=<secret key>
```

The key can do whatever its user can, so a separate user with access to only this bucket is safer. Oracle's free plan allows 50,000 requests a month. Browsers keep the photos they have loaded, so they rarely ask twice.

## 4. Deploy

```bash
bun run build
bunx cf deploy --prebuilt --secrets-file .env.production.local
```

Open your address and create an account. Anyone who can open it can sign up.

## Update

```bash
git pull
bun install
bun run db:migrate:remote
bun run deploy
```

If an update adds lines to step 3, add them to your file and deploy as in step 4 instead.

## Good to know

- **Forgotten passwords can't be reset**, because no email is sent. Ask people to add a passkey.
- **Cost:** the free plan allows 100,000 requests and 100,000 written rows a day. Adding an expense writes only a few rows. When a limit is reached, the app keeps working offline and sends the changes later.
- **Cloud AI** uses Workers AI's free daily share, and only for people who switch it on. The limits are at the top of `web/src/api/ai.ts`.
- **Backups:** D1 keeps 7 days of history on the free plan. Photos are not part of it. For a copy of your own, use "Export CSV" in a group's settings.

## Connect an AI assistant

Billicious is an MCP server at `https://split.example.com/api/mcp`. The address is also under Account > Connected apps, with a copy button. It needs no extra setup, but Claude and ChatGPT connect from their own servers, so it only works with an address that is open to the internet, not `localhost`.

- **Claude:** open Connectors, choose Add custom connector and paste the address. See [Claude's guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
- **ChatGPT:** add a custom MCP server with the address and choose OAuth. See [ChatGPT's guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).
- **Claude Code:** `claude mcp add --transport http billicious https://split.example.com/api/mcp`, then `/mcp` to sign in. This one works with `localhost` too.

Each person signs in and allows it for themselves. The assistant then sees only their groups. It can read, add expenses and payments, comment and send reminders, at most 100 additions a day. It can't edit or delete anything. Disconnect it under Account, which works at once.

## Use your own AI server

Under Account, enter the address of anything with an OpenAI-style API, such as `http://localhost:11434/v1` for Ollama.

- The server must allow requests from your site. For Ollama: `OLLAMA_ORIGINS=https://split.example.com ollama serve`.
- `localhost` works in Chrome and Firefox, and Chrome may ask for permission first. Safari blocks it. For a server on another computer, give it an `https://` address.
- Pick a model that can look at photos for the best receipts, and switch that on below the model.
