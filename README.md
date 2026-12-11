# Pravaha

Pravaha is a web platform for nonprofit organizations, built on
[Payload CMS](https://payloadcms.com) 4 and [Next.js](https://nextjs.org) 16
over PostgreSQL. Its modules are Payload plugins: content, donations,
events and registration, a store, subscriptions and newsletters,
locations, member accounts and translation. They live in their own
repository, [payload-plugins](https://github.com/pravahaone/payload-plugins),
mounted here at `plugins/` as a git submodule. `apps/starter` is the
reference app that composes them.

## Quick start

You need Node 24.22.3 or newer, pnpm 12 (the root `package.json` pins the
version) and a PostgreSQL server.

```shell
git clone --recurse-submodules https://github.com/pravahaone/pravaha.git
cd pravaha
pnpm install
cp apps/starter/.env.example apps/starter/.env.local
```

In `apps/starter/.env.local`, set `PAYLOAD_SECRET` (`openssl rand -hex 32`)
and, if your database is not `postgresql://localhost:5432/pravaha`,
`DATABASE_URL`. Then:

```shell
pnpm starter payload migrate
pnpm starter payload seed
pnpm starter dev
```

The site runs at <http://localhost:3000> and the admin panel at `/admin`.
Set `MAIL_SINK_DIR=.mail-sink` in `apps/starter/.env`, restart, sign up on
the site, open the verification link from the newest file in
`apps/starter/.mail-sink`, then make the account a superuser:

```shell
pnpm starter payload users:grant-role you@example.com core:superuser
```

## Documentation

The guides are in `apps/docs`; `pnpm --filter @pravahaone/docs dev` serves
them on port 3100. Start with `getting-started.mdx` for a local setup and
`deployment.mdx` for a production one, Vercel's project settings included.

## Contributing

`CONTRIBUTING.md` says how to set up, what a pull request must pass and how
a release is cut. `AI_POLICY.md` is the policy on AI tools, and
`SECURITY.md` says how to report a vulnerability.

`AGENTS.md` is the guide for coding agents: the layout, the commands and the
rules the code follows.

## License

MIT; see `LICENSE`.
