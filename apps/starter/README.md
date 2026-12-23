# The starter site

Every Pravaha module installed in one Payload and Next.js app: the site,
the admin panel at `/admin`, and the site's own adapters in
`src/adapters/` (database, delivery, storage, wallets), read from its
environment. `@pravahaone/create` scaffolds a new site from these files,
and the end-to-end suite runs against this app.

## Run it

From the repository root, with Node 24.22.3 or a later 24, or Node 26.13.1 or
later, and a Postgres database:

```shell
pnpm install
cp apps/starter/.env.example apps/starter/.env.local
# Set PAYLOAD_SECRET, and DATABASE_URL if yours differs, in .env.local first
# (openssl rand -hex 32 makes a secret).
pnpm starter payload migrate
pnpm starter dev
```

`.env.example` says what each variable does and what happens when it is
unset. [Getting started](../docs/content/docs/getting-started.mdx) walks
through the first account and the checks.

## Deploy it

[Deployment](../docs/content/docs/deployment/index.mdx) covers the Vercel
project settings, storage, email, payments and the job queue.
`vercel.json` runs the queue every minute, which needs a Vercel plan whose
cron runs more than once a day. On a plan that does not, email queued
outside a request waits for the next run.

## License

MIT
