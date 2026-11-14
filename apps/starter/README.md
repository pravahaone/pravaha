# The reference site

Every Pravaha module installed in one Payload and Next.js app: the site, the
staff panel at `/admin`, and the site's own adapters in
`src/adapters/` (database, delivery, storage, wallets), read from its
environment. `@pravahaone/create` scaffolds a site from these files;
this app is also what the end-to-end suite runs against.

## Run it

From the repository root, with Node 24 and a Postgres database:

```shell
pnpm install
cp apps/starter/.env.example apps/starter/.env.local
# Set PAYLOAD_SECRET, DATABASE_URL and FIELD_ENCRYPTION_KEYS in .env.local first
# (openssl rand -hex 32 makes a secret or a key).
pnpm starter payload migrate
pnpm starter dev
```

`.env.example` says what each variable does and what unset means;
[Getting started](../docs/content/docs/getting-started.mdx) walks through
the first account and the checks.

## Deploy it

[Deployment](../docs/content/docs/deployment.mdx) has the Vercel project
settings (root directory, Node version, the variables), the storage a
deploy keeps, and the job queue. `vercel.json` runs the queue every
minute, which needs a plan whose crons run more than once a day; on one
that does not, mail queued outside a request waits for the next run.
