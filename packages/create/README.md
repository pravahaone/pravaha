# @pravahaone/create

The scaffold of a Pravaha site, in the shape of `create-payload-app`. It
writes a new app from the starter's own files, with only the modules you
choose.

- A catalog of the modules a site may install, and what each needs
- The starter's route files, adapters and infrastructure, copied as they
  are for the modules chosen
- `payload.config.ts`, `pravaha.config.ts` and `renderers.ts` written for
  that choice
- A `.env.local` with a generated value for each secret
- The site's own palette, generated from its brand color
- Renderers the site wants to own, copied from the registry

## Use

A site needs Node 24.22.3 or a later 24, or Node 26.13.1 or later; pnpm
12; and a PostgreSQL database. The platform's tests run on PostgreSQL 19.
The site is installed and run with pnpm: the patch, the overrides and the
release-age rule it carries are in its `pnpm-workspace.yaml`, which only
pnpm reads.

To make a site in a folder of its own:

```sh
pnpm create @pravahaone my-site --timezone America/New_York
```

Or, with npm, which takes the options after `--`:

```sh
npm create @pravahaone my-site -- --timezone America/New_York
```

`pnpm create pravahaone`, `npm create pravahaone` and
`npx create-pravahaone` run the same scaffold.

Whichever makes the site, pnpm installs and runs it. The site names the
platform's packages at exactly the scaffold's own version, and each plugin
at the exact version the starter names.

Inside Pravaha's workspace, to make an app under `apps/` as the starter
is:

```sh
pnpm --filter @pravahaone/create scaffold apps/my-site \
  --modules store,donation --locales en,es --timezone America/New_York
```

| Option                         | What it sets                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--modules <a,b>`              | The modules beside the base (content, profile and messaging, which every site has). What they need is added                                                                                |
| `--locales <en,es>`            | The languages the site publishes in, written as BCP 47 writes them (`pt-br` becomes `pt-BR`). One written right to left, as `ar`, is marked `rtl: true`. Default: `en`                     |
| `--default-locale <en>`        | The default language, one of `--locales`. Default: the first                                                                                                                               |
| `--timezone <zone>`            | The site's IANA time zone, such as `America/New_York`; a raw offset such as `+05:30` is refused. Required                                                                                  |
| `--brand <#rrggbb>`            | The brand color its own palette is generated from, or OKLCH `L,C,H`. A color that fails the generator's contrast checks is refused. Default: the default theme's seeds                     |
| `--currency <USD>`             | The currency it sells and takes donations in. Default: `USD`                                                                                                                               |
| `--db-connection-string <url>` | Its PostgreSQL database, written as `DATABASE_URL`. Default: `postgres://postgres:<password>@127.0.0.1:5432/<name>`, as `create-payload-app` offers, with the app's name as the database's |
| `--name <name>`                | The app's package name. Default: the directory's, lowercased and hyphenated                                                                                                                |
| `--stays`                      | With reservation, take stay requests (overnight bookings) and write the stays' pages and check-in. Asked only when reservation is chosen. Default: off                                     |
| `--own <a,b>`                  | Renderers the site owns: the registry's `content-renderer-*` items, copied under `src/components/pravaha/` and named in `renderers.ts`. See [Own a renderer](#own-a-renderer)              |
| `--agents`                     | Let signed-in staff connect an AI agent (MCP), which drafts posts and reads tags and media as its person. Asked when not given; `--no-agents` answers no. Default: off                     |
| `--agents-publish`             | With `--agents`, let the agent also publish and delete posts where its person may. Asked only after a yes to agents. Default: drafts only                                                  |
| `-y`, `--yes`                  | Ask nothing, and take the defaults for whatever is not given. `--timezone` has none and must be given                                                                                      |
| `--cwd <path>`                 | Where a relative directory is read from. The `scaffold` script passes the folder you run it in                                                                                             |

It asks for most of what no option gives; `--name`, `--own` and `--cwd`
are never asked, and each has its default. At a terminal, it asks
again, with the reason, when it cannot use an answer. An option or a piped
answer it cannot use ends the run, and nothing is written. Answers piped in
are read in order, one line for each question.

It writes into an empty folder. The `.env.local` holds a generated value
for `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `PREVIEW_SECRET`,
`CRON_SECRET` and `FIELD_ENCRYPTION_KEYS`, as `create-payload-app`
generates its own, the database's connection string, and the site's
address in development (`NEXT_PUBLIC_SERVER_URL=http://localhost:3000`).
Every other setting is commented out. The site's `.env.example` is the
starter's,
without the sections of modules the site does not install and without
what the starter's says of its own scripts, test suites and seed.

It then prints what to run next, in the site's folder (inside the
workspace, from the root with `pnpm --filter <name>`). While the
connection string still holds the placeholder `<password>`, it first says
to put the real password into `DATABASE_URL`:

1. `cd my-site`, then `pnpm install`
2. `pnpm payload access:check --prune`, which fits the two access files to
   the modules installed
3. `pnpm payload generate:types`
4. `pnpm payload migrate:regenerate`, then `pnpm payload migrate`. After
   each schema change until the baseline (`pnpm payload migrate:baseline`,
   cut before the first release to production), run `migrate:regenerate`
   again and then `pnpm payload migrate:fresh`, which empties the database.
5. Start the site with `pnpm dev`, uncomment `EMAIL_SINK_DIR` in
   `.env.local`, sign up, and open the verification link from the newest
   file in `.email-sink`.
6. `pnpm payload users:grant-role <you> core:superuser`. The admin panel
   has no first-account form, since accounts are the site's. In a
   production build, that account opens `/admin` only once it has turned on
   two-step verification, from its security page on the site. `dev` does
   not ask for it.
7. Make a page whose slug is `home`, with at least one block in its layout.
   Until there is one, the site's root answers 404.
8. Publish the terms of use (a legal document of type `terms`) before you
   invite anyone. Until they are published, a sign-up records no
   acceptance, and the server log says so.

`pnpm build` fetches the site's fonts from Google. The site then serves
them itself.

A production build refuses to start without the bot check's secret
(`TURNSTILE_SECRET_KEY`), or with a test secret, unless the site's address
is localhost. The site's `.env.example` says how to run without the check.

Each language's badge is its language subtag where no other chosen
language shares it. A badge in the language's own script is the site's to
write.

## Own a renderer

A renderer is one of the registry's `content-renderer-*` items: a block's
renderer, a hero, or a listing view and its variant. Each says in
`meta.renderer` which key of `renderers.ts` it draws.

`--own` copies an item's files from the workspace's `registry.json` to
where `shadcn add` puts them (`src/components/pravaha/…`), keeping their
imports of `@pravahaone/ui`. It adds the libraries they import to
`package.json` and names each in `renderers.ts`. The copies are the site's
from then on: a later version of the platform changes its own renderer and
not the site's copy.

## The catalog

`src/catalog.ts` names every module a site may install, with:

- its package, and the modules it needs (what its `package.json` declares)
- what the app lists for it: the packages its admin components come from,
  which the import map names
- whether it ships messages, and whether Next compiles it
- whether every site has it
- which groups of `@pravahaone/next/views` are its pages

`getClosure(chosen)` is what a choice installs.

## The starter's files

`src/files.ts` says what the scaffold does with each file `apps/starter`
tracks:

| Kind                    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| packed                  | Copied as it stands for a site that installs its module: every route file (its module is the one whose view group it imports, else the one whose segment it sits under), the proxy, the adapters, `infra/`, the root module a site fills in, and the two access files, which `payload access:check --prune` fits to the modules installed                                                                                                                                                                                                                                                                 |
| written, the scaffold's | Written from the catalog, and for every module exactly the reference app's file: the root layout, the header, footer, providers and account reminders, the messages, the protected routes, `next.config.ts`                                                                                                                                                                                                                                                                                                                                                                                               |
| written, the site's     | Written once and the site's to edit: `payload.config.ts`, `pravaha.config.ts`, `renderers.ts`, `calendar-locales.tsx` (the birthdate calendar's locales for the languages chosen), `src/app/(frontend)/palette.css` (its own palette, generated and declared in `theme.palettes`), `package.json` (whose `check` runs the reference app's four core checks and its type check), `tsconfig.json`, `.env.example` (the reference app's, with only the installed modules' sections), and `access-routes.json`, the reference app's list of who may call each route handler, written under the new app's path |
| the reference app's own | Its tests, scripts, seed, blocks and schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

A file the starter gains is refused until it is classified. A template the
scaffold owns is changed in `src/`, and `pnpm write:reference` writes the
result into the starter.

## Outside the workspace

`pnpm build` ends by writing `dist/template/` from the workspace: the
starter's packed files, the palette generator, the renderers a site may
own, the root's patch, and `template.json` with every version range
written out. The published package carries it, so a site is made from the
starter as it was at that version.

A site outside the workspace differs from an app inside it in what the
workspace's root would give it:

| File                             | Outside the workspace                                                                                                                                          |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                   | Real ranges; the workspace's packages at exactly the scaffold's version; `engines.node` and `packageManager` as the root's; no config package of the workspace |
| `pnpm-workspace.yaml`, `patches` | The root's install settings, patch and overrides, with the platform's packages let through the one-day wait                                                    |
| `tsconfig.json`                  | The workspace's compiler options, written out                                                                                                                  |
| `oxlint.config.ts`, `lint/`      | The starter's lint rules, written out, and the workspace's own lint plugin                                                                                     |
| `next.config.ts`                 | No Turbopack root above the site                                                                                                                               |
| `src/app/(frontend)/globals.css` | The site's entry stylesheet: the kit's, and each installed package named for Tailwind                                                                          |
| `infra/`, `access-routes.json`   | Not written: the Terraform names the repository's modules, and only the workspace checks the routes' file                                                      |

## Limits

- Such a site cannot remake its palette: the generator is the scaffold's.
- The migration check needs a database, so the scaffold leaves it to the
  site.

## Development

- `pnpm test:unit` holds the catalog against the modules' `package.json`
  files and the view groups, classifies every file the starter tracks,
  checks that no written file imports a module its choice does not install,
  and holds the scaffold's own files and dependency list to the starter's.
- `pnpm check` type-checks the package, then scaffolds the base alone,
  every module, and each optional module alone into the workspace's
  `.scaffolds/`, three at a time. For each it generates the Payload types,
  fits and checks the access files, checks the routes against the
  reservations, and type-checks the app as the starter checks itself.
- `pnpm lint`, as in every package.
- `pnpm check:create`, from the workspace's root, packs every package the
  workspace publishes, serves them from a registry on `127.0.0.1` that asks
  the public one for the plugins (`CHECK_CREATE_UPSTREAM` names another),
  scaffolds a site outside the workspace with `pnpm create` and
  `npm create`, and installs, lints, migrates, builds, starts and visits it.
  It needs a database (`DATABASE_URL`) and the public registry, so it is
  CI's.

## License

MIT
