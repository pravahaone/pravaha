# Pravaha

A web platform for organizations, built on
[Payload CMS](https://payloadcms.com) 4 and [Next.js](https://nextjs.org) 16,
on PostgreSQL. Payload 4 is in beta.

- Pages, posts, forms, search and legal documents
- Member accounts, with consent and erasure built in
- Newsletters with double opt-in
- Donations, events and registrations, overnight stays, and a store, paid
  through Stripe
- Locations and long-form publications
- Every locale under its own URL, with machine translation saved as drafts
- A theme of identities and palettes, with contrast checked

The modules are Payload plugins in their own repository,
[payload-plugins](https://github.com/pravahaone/payload-plugins), installed
here from npm. `apps/starter` is the starter site that puts them together.

## Quick start

To make a site of your own without this source, use the scaffold:
`pnpm create @pravahaone my-site`. [Its README](packages/create/README.md)
says what it asks and what it writes. The steps below run the starter site
in a clone of this repository.

You need Node 24.22.3 or a later 24, or Node 26.13.1 or later; pnpm 12 (the
root `package.json` pins the version); and a PostgreSQL server.

```shell
git clone https://github.com/pravahaone/pravaha.git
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
To make yourself the superuser:

1. Set `EMAIL_SINK_DIR=.email-sink` in `apps/starter/.env.local` and restart.
2. Sign up on the site, and open the verification link from the newest
   file in `apps/starter/.email-sink`.
3. Grant the role:

   ```shell
   pnpm starter payload users:grant-role you@example.com core:superuser
   ```

## Documentation

The guides are published at <https://pravahaone.github.io/pravaha/> as of
the latest release. Their source is in `apps/docs`;
`pnpm --filter @pravahaone/docs dev` serves them on port 3100. Start with
[Getting started](apps/docs/content/docs/getting-started.mdx) for a local
setup, and [Deployment](apps/docs/content/docs/deployment/index.mdx) to
deploy a site.

## Contributing

- `CONTRIBUTING.md`: how to set up, what a pull request must pass and how a
  release is made
- <https://github.com/pravahaone/.github>: the policy on AI tools and how to
  report a vulnerability
- `AGENTS.md`: the guide for coding agents, with the layout, the commands
  and the rules the code follows

## License

MIT. See `LICENSE.md`.
