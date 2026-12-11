# @pravahaone/create

The scaffold of a Pravaha site on `@pravahaone/next`, in the shape `create-payload-app` has: it holds a catalog of what it
installs, packs the files it writes as they stand from the reference app,
as Payload packs its blank starter's route files, and writes what varies
with the modules chosen.

## Use

Inside Pravaha's workspace, as an app under `apps/` as the reference app
is:

```sh
pnpm --filter @pravahaone/create scaffold apps/my-site \
  --modules store,donation --locales en,es --time-zone America/New_York
```

| Option                         | What                                                                                                                                                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--modules <a,b>`              | The modules beside the base (content, profile and messaging, which every site has); what they need is added                                                                                                     |
| `--locales <en,es>`            | The languages the site publishes in, written as BCP 47 writes them (`pt-br` is `pt-BR`); `en` by default                                                                                                        |
| `--default-locale <en>`        | Its default language, one of `--locales`; the first by default                                                                                                                                                  |
| `--time-zone <zone>`           | Its IANA time zone; required, since the site's zone is its own to say                                                                                                                                           |
| `--brand <#rrggbb>`            | Its brand color, which its own palette is generated from (or OKLCH `L,C,H`); the default theme's seeds when absent; a color that fails the generator's contrast checks is refused                               |
| `--currency <USD>`             | The currency it sells and takes gifts in; `USD` by default                                                                                                                                                      |
| `--db-connection-string <url>` | Its PostgreSQL database, written as `DATABASE_URL`; `postgres://postgres:<password>@127.0.0.1:5432/<name>` by default, the shape `create-payload-app` offers, with the app's name as the database's             |
| `--name <name>`                | The app's package name; the directory's, lowercased and hyphenated, by default                                                                                                                                  |
| `--stays`                      | With reservation, takes stay requests (overnight bookings) and writes the stays' pages and house desk; asked only when reservation is chosen, and off by default                                                |
| `--own <a,b>`                  | Renderers the site owns: the registry's `content-renderer-*` items (a block, a hero or a listing view), copied under `src/components/pravaha/` and named in `renderers.ts`, so they draw in place of upstream's |
| `--agents`                     | Lets signed-in staff connect an AI agent (MCP), which drafts posts and reads tags and media as its person; off by default, and asked when not given (`--no-agents` answers no)                                  |
| `--agents-publish`             | With `--agents`, lets that agent also publish and delete posts where its person may; drafts only by default, asked only after a yes to agents                                                                   |
| `--yes`                        | Takes the defaults for whatever is not given, where otherwise it asks                                                                                                                                           |

It writes into an empty directory, with a `.env.local` that holds a
generated value for each secret (`PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`,
`PREVIEW_SECRET`, `CRON_SECRET`, as `create-payload-app` generates its
own) and the database's connection string, every other setting commented
out. It prints what to run
next: install, fit the access files to the modules installed
(`payload access:check --prune`), generate the types, write the one
migration (`payload migrate:regenerate`, run again after each schema change
until the first baseline) and run it, start, then uncomment
`MAIL_SINK_DIR` in `.env.local`, sign up on the site, verify from the link in
`.mail-sink`, grant that account `core:superuser` (`payload
users:grant-role`; the staff panel has no first-account form, since
accounts are the site's), and make a page whose slug is `home`, without
which the site's root is a 404. Each language's
badge is its language subtag where no other language chosen shares it;
a badge in the language's own script (the reference app's `हि`) is the
site's to write. A scaffold of the
base alone was run so in the workspace: the panel, the posts, the search,
the feeds, the sitemap, the robots file and the manifest answered, and
the account sent a visitor to sign in. Outside the workspace it refuses: the platform's packages do not
install elsewhere yet, and the scaffold's ranges are the reference app's
(`workspace:*`, `catalog:`).

## The catalog

`src/catalog.ts` names every module a site may install: its
package, the modules it needs beside it (what its `package.json`
declares), what the app lists for it (the packages its admin components
come from, which the import map names), whether it ships messages and
whether Next compiles it, whether every site has it, and which groups of
`@pravahaone/next/views` are its pages. `closureOf(chosen)` is what a choice
installs.

## Owning a renderer

A renderer is one of the registry's `content-renderer-*` items: a block's
renderer, a hero, or a listing view and its variant, each saying in
`meta.renderer` which key of `renderers.ts` it draws. `--own` copies an item's
files from the workspace's `registry.json` where `shadcn add` puts them
(`src/components/pravaha/…`), keeping their imports of `@pravahaone/ui`,
which the site already has, lists the libraries they import in
`package.json`, and names each in `renderers.ts`. The copies are the
site's from then on; upstream's changes reach them only by owning
again.

## The reference app's files

`src/files.ts` says what the scaffold does with each file `apps/starter`
tracks:

| Kind                    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| packed                  | Copied as it stands for a site that installs its module: every route file (its module is the one whose view group it imports, else the one whose segment it sits under), the proxy, the adapters, `infra/`, the root module a site fills in, and the two access files, which `payload access:check --prune` fits to the modules installed                                                                                                                                                                             |
| written, the scaffold's | Written from the catalog, and for every module exactly the reference app's file: the root layout, the header, footer, providers and account reminders, the messages, the protected routes, `next.config.ts`                                                                                                                                                                                                                                                                                                           |
| written, the site's     | Written once and the site's to edit: `payload.config.ts`, `pravaha.config.ts`, `renderers.ts`, `src/app/(frontend)/palette.css` (its own palette, generated and declared in `theme.palettes`), `package.json` (whose `check` runs the reference app's four core checks and its type check), `tsconfig.json`, `.env.example` (the reference app's, with only the installed modules' sections), and `access-routes.json`, the reference app's word on who may call each route handler written, under the new app's path |
| the reference app's own | Its tests, scripts, seed, blocks and schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

A file the reference app gains is refused until it is classified. A
template the scaffold owns is changed in `src/`, and `pnpm
write:reference` writes the result into the reference app.

## Development

`pnpm test:unit` holds the catalog against the modules' `package.json`
files and the binding's view groups; classifies every file the reference
app tracks; walks each packed and written file's imports through the
binding, for the base and several choices, so a file that reaches a
module its choice does not install fails; holds the scaffold's own files,
for every module, to the reference app's, and its dependency list to the
reference app's. `pnpm check` type-checks the package, then scaffolds the
base alone, every module, and each optional module alone into the
workspace's `.scaffolds/`, three at a time, and for each generates its
Payload types, fits and holds its access files, checks its routes against
the reservations, and type-checks it as the reference app checks itself;
the migration check needs a database and is the site's. `pnpm lint`
as in every package.
