# Host your own Billicious

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up), Bun 1.5+ and Node 22.18+.

## 1. Choose the address

Use a domain on your Cloudflare account, or the free `billicious.<your-subdomain>.workers.dev`. The dashboard shows your subdomain under Workers & Pages.

Passkeys only work on the address they were made for, so decide now rather than later. For your own domain, add `domains: ["split.example.com"],` below `name` in `web/cloudflare.config.ts`.

## 2. Make the database

```bash
git clone https://github.com/BioHazard786/Billicious
cd Billicious/web
bun install
bunx cf auth login
bunx cf d1 create --name billicious
```

Put the ID it prints in `web/package.json`, under `config.d1`. Then create the tables:

```bash
bun run db:migrate:remote
```

## 3. Set the secrets

Put these in `web/.env.production.local`, which git ignores. The secret is the output of `openssl rand -hex 32`. The address has no slash at the end.

```bash
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=https://split.example.com
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Leave the Google values empty to hide Google sign-in. To offer it, make an OAuth client in the [Google Cloud console](https://console.cloud.google.com/apis/credentials) with the redirect address `https://split.example.com/api/auth/callback/google`.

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

## Good to know

- **Forgotten passwords can't be reset**, because no email is sent. Ask people to add a passkey.
- **Cost:** the free plan allows 100,000 requests and 100,000 written rows a day. Adding an expense writes only a few rows. When a limit is reached, the app keeps working offline and sends the changes later.
- **Cloud AI** uses Workers AI's free daily share, and only for people who switch it on. The limits are at the top of `web/src/api/ai.ts`.
- **Backups:** D1 keeps 7 days of history on the free plan. For a copy of your own, use "Export CSV" in a group's settings.

## Use your own AI server

Under Account, enter the address of anything with an OpenAI-style API, such as `http://localhost:11434/v1` for Ollama.

- The server must allow requests from your site. For Ollama: `OLLAMA_ORIGINS=https://split.example.com ollama serve`.
- `localhost` works in Chrome and Firefox, and Chrome may ask for permission first. Safari blocks it. For a server on another computer, give it an `https://` address.
- Pick a model that can look at photos for the best receipts, and switch that on below the model.
