# Pravaha: a guide for coding agents

Pravaha is a web platform for organizations: Payload CMS 4 and
Next.js 16 over PostgreSQL, MIT, one pnpm and Turborepo workspace. A site is
an app that lists Payload plugins in its config; `apps/starter` is the
reference app. Nothing that belongs to one organization is hardcoded.

`README.md` has the quick start and `CONTRIBUTING.md` the rules for a pull
request. Each package's README says what that package is for.

Your work reaches this repository through a person who has read it and can
explain it. The AI policy at <https://github.com/pravahaone/.github> says
what is asked of them, so leave them something they can check: a small
change, the commands you ran and what they printed.

## Layout

- `apps/starter`: the reference app. Route files that pass the config to
  the views in `packages/next`, as Payload's own admin routes do;
  `src/payload.config.ts` and `src/pravaha.config.ts`; the migration in
  `src/migrations`; the seed; the suites in `test/int` and `test/e2e`.
- `apps/docs`: the documentation site. `pnpm --filter @pravahaone/docs dev`
  serves it on port 3100.
- `packages/core`: `pravaha()`, which assembles the plugins into one Payload
  config, with the site config, the environment readers and the boot report,
  access, refusals and the commands it adds to Payload's CLI.
- `packages/next`: the binding to Next.js, one folder of pages and sections
  per plugin under `src/`. No plugin imports it.
- `packages/theme`: tokens, palettes and the guards that keep other packages
  on them. `packages/ui`: shadcn's components on Base UI, generated.
- `packages/create`: the scaffold for a new site. Its catalog of plugins is
  tested against the starter's files. `packages/create-pravahaone` starts it
  under the name without the scope.
- The plugins: the `payload-plugins` repository, with its own `AGENTS.md`.
  Its packages (`@pravahaone/payload-*` and `@pravahaone/shared`) are
  installed from npm, at the versions the lockfile holds; their source is
  not in this workspace. A change there is a commit and a release in that
  repository; this one then takes the released version in a commit of its
  own.
- `tools/`: `oxlint-config`, `typescript-config`, and in `tools/scripts` the
  repository's own checks and the release script. oxfmt reads the root
  `oxfmt.config.ts`.
- `infra/`: OpenTofu modules for what a site needs outside the app (storage
  buckets, keys, Vercel's variables, the nightly backup) and the backup's
  scripts. `apps/starter/infra` is the root module a site copies. A person
  with the organization's credentials applies it, never CI and never an
  agent.

## Commands

Run them from the root.

| Command                  | What it does                                                         |
| ------------------------ | -------------------------------------------------------------------- |
| `pnpm install`           | Installs the workspace, with the plugins from npm                    |
| `pnpm check`             | Every guard: types, lint, format and the scripts in `tools/scripts`  |
| `pnpm check:types`       | The type check alone                                                 |
| `pnpm lint`              | oxlint over every package; `pnpm lint:fix` fixes what it can         |
| `pnpm format:check`      | oxfmt over the files git tracks; `pnpm format` rewrites them         |
| `pnpm test:unit`         | The unit tests. They need no database                                |
| `pnpm test:scripts`      | The tests of the scripts under `tools/scripts`                       |
| `pnpm test:int:fresh`    | This repository's integration suites, each on a fresh database       |
| `pnpm test:int`          | The integration suites on the databases the environment names        |
| `pnpm test:e2e`          | Playwright over the app's production build                           |
| `pnpm test`              | `test:unit` and `test:int` in every package                          |
| `pnpm build`             | Builds every package and both apps                                   |
| `pnpm dev`               | Every package's `dev` task; `pnpm starter dev` is the app alone      |
| `pnpm starter <script>`  | Runs a script of `apps/starter`, such as `pnpm starter payload seed` |
| `pnpm generate:registry` | Rewrites `registry.json` from the sections and the theme's gallery   |
| `pnpm check:infra`       | Formats, validates and tests the OpenTofu modules; needs `tofu`      |
| `pnpm check:create`      | Scaffolds a site outside the workspace from the packed packages      |
| `pnpm clean`             | Removes build output and caches                                      |
| `pnpm release <version>` | Cuts a release; see `CONTRIBUTING.md`. The maintainer's, not yours   |

The integration and end-to-end suites need a PostgreSQL server.
`pnpm test:int:fresh` makes its databases on the server
`PRAVAHA_INT_DATABASE_URL` names. The app's own suites
(`pnpm starter test:int`, `pnpm test:e2e`) read `DATABASE_URL`, migrated and
seeded first: `pnpm starter payload migrate`, `pnpm starter payload seed`.
`pnpm check:create` reads `DATABASE_URL` too, and wants that database
empty: it migrates the site it scaffolds there.

Payload's CLI carries this platform's commands too:
`pnpm starter payload access:check`, `config:show`, `migrate:check`,
`migrate:regenerate`, `routes:check`, `types:check`, `users:grant-role`.

## How the checks are tiered

`.github/workflows/test.yml` runs them cheapest first. Do the same locally.

1. `pnpm check`, and the docs site's build
   (`pnpm --filter @pravahaone/docs build`). No database. Commit messages
   are checked here too.
2. `pnpm test:unit`, `pnpm check:infra`.
3. `pnpm test:int:fresh`. Needs PostgreSQL.
4. `pnpm starter test:int` and `pnpm test:e2e`. Need PostgreSQL and a
   production build. `pnpm check:create`. Needs PostgreSQL and the
   registry.

Run `pnpm check` and `pnpm test:unit` before you say a change works. A
passing check does not show that a page is right: open the page.

## Rules

1. **Payload first.** Before you design or write anything, read how Payload
   or one of its first-party plugins already does it, in the installed
   source under `node_modules/`, and take that shape. Then look for a
   maintained library. Write your own code only for what is left, and say
   in the commit or the pull request what you found and why it did not
   serve.
2. **Check a library against `node_modules/`**, not against memory or a
   web page. An empty search is not proof that something is absent.
3. **`core` assembles the plugins; no plugin imports `core`.** A plugin
   imports nothing from this repository: not `core`, not `next`, not
   `theme`, not `ui`. Its lint config (`pravahaModule()`), in its own
   repository, refuses it. What a plugin needs
   from a site it takes as an option, and its adapter in
   `packages/core/src/plugin` supplies it.
4. **Access is declared through named capabilities.** Every collection and
   global declares every operation with the helpers of
   `@pravahaone/core/access`, never with an inline function.
   `pnpm starter payload access:check` reads the declarations off the
   resolved config; `apps/starter/access-check.json` holds what is still
   undeclared and may only shrink. Every endpoint is named in
   `apps/starter/access-endpoints.json` with who may call it.
5. **User-facing strings live in message files.** A page's strings are a
   package's `messages/<locale>.json`, one file per locale, and every key
   is in every file. The admin panel's strings are
   `src/translations/languages/<language>.ts`, each typed against English.
   A server names what it refuses by a message key (`createRefusalError`,
   `createRefusalResponse` from `@pravahaone/shared/payload`) and the page words
   it. No page shows a sentence a server wrote.
6. **Migrations, not schema push.** The app's database adapter sets
   `push: false`. `apps/starter` is a reference app, not one to run in
   production, so it keeps a single migration: after a schema change run
   `pnpm starter payload migrate:regenerate`, commit the result with the
   change, and make the database again from it.
   `pnpm starter payload migrate:check` fails until you do, and
   `pnpm starter check` runs it again with a bucket's variables set
   (`check:migrations:bucket`), since the one migration has to fit
   whichever storage a site uses. A real site keeps its own migrations and
   adds to them.
7. **Generated files are regenerated, never edited.**
   `apps/starter/src/payload-types.ts` (`pnpm starter generate:types`),
   `registry.json` (`pnpm generate:registry`),
   `packages/ui/src/components/ui/` and
   `packages/next/src/profile/better-auth-ui/` (the `--sync` mode of
   `tools/scripts/shadcn-ui.mjs` and `tools/scripts/better-auth-ui.mjs`).
   Never run `shadcn init` here.
8. **Interactive parts come from the registry, whole.** A menu, dialog,
   popover, sheet, tabs, combobox, tooltip, accordion, or anything else that
   opens, closes, holds focus or answers keys is the generated component in
   `packages/ui/src/components/ui/`, used with all of its parts: its
   trigger, its content, its link, its close. Do not put your own element in
   the place of one part, do not import `@base-ui/react` outside that
   folder, and do not set `role`, `aria-expanded` or key handlers by hand.
   The sign-in and security screens are better-auth-ui's in the same way: a
   step of ours never reads or steers the library's form from outside. When
   the generated component cannot do what is needed, stop and ask the
   maintainer before writing; the answer is usually a newer registry item,
   an option on a part, or a smaller design. A departure he accepts carries
   a comment with his reason and a browser test of the component's standard
   behavior: it opens, it closes on an outside press, on Escape and when a
   link in it is followed, and focus returns.
9. **No module-level registries.** What one plugin registers with another
   is kept on Payload's config, as content's registry is on
   `config.custom`. A variable at module scope outlives the config that
   filled it and leaks between two configs in one process.
10. **The environment is read in one place.** Inside the packages,
    `process.env` is read by the readers of `@pravahaone/core/env` alone. A
    plugin reads no environment: it takes values as options and warns
    through `payload.logger` about one it cannot use. Config lives in
    source, content in the CMS.
11. **A package's modules sit in tiers.** In core, the server plugin sits
    anywhere under `src/`; admin components in `src/client` (and `src/rsc`
    for one the panel renders on the server); the requests a page makes in
    `src/api`, plain functions with no React; hooks and providers over them
    in `src/react`. The pages themselves are `packages/next`'s. An
    `index.ts` is an entry in the manifest's `exports` or does not exist.
    Do not import `server-only`: it stops the CLI and the tests.
12. **Every locale is URL-prefixed** and the default language is the
    fallback. Ask whether a document is published with `buildPublishedWhere`
    from `@pravahaone/shared/payload` (under the platform, the `published`
    rule of `@pravahaone/core/access`), never by writing `_status` out.
    Legal documents are never machine-translated.
13. **A version is written once**, in the catalog of `pnpm-workspace.yaml`,
    and referenced as `catalog:`. A new release waits a day
    (`minimumReleaseAge`). A file under `patches/` is keyed to the exact
    version it patches.
14. **Names and comments.** Files and folders are kebab-case. Every export
    has JSDoc, and an export nothing imports is not exported (`knip`). A
    comment states the rule the code follows, never its history: no dates
    and no ticket numbers.
15. **Pages.** A link that looks like a button is a link styled with
    `buttonVariants`, not a button. A page reads its query on the server,
    from `searchParams`. A form whose fields depend on each other is a
    `usePravahaForm` from `@pravahaone/ui`. A postal address follows its
    country through `getAddressRules` of `@pravahaone/payload-fields/address`.
16. **Payload's own traps.** Clear an array field with `[]`, never `null`.
    Type a hook with Payload's generics
    (`CollectionBeforeChangeHook<Event>`).
17. **Tests.** A skipped spec is not a pass. Do not raise the allowance in
    `apps/starter/scripts/check-e2e-skips.mjs` to get a run through.

## Upstream guides

The installed source comes first: versions are pinned and Payload 4 is a
beta, so read the package under `node_modules/` for what the code does, and
these guides only to find your way. Ours are under `apps/docs/content/docs/`.
Where an index lists one per release line, read the line pinned here.

- Payload: <https://payloadcms.com/llms.txt>, an index per major version.
- Next.js: <https://nextjs.org/llms.txt>, names an index per major version.
- shadcn/ui: <https://ui.shadcn.com/llms.txt>, guides, MCP server and skills.
- Base UI: <https://base-ui.com/llms.txt>, its guides and release notes.
- Vitest: <https://vitest.dev/llms.txt>, its guides and config options.

A package may have its own `AGENTS.md` with the guides of the libraries it
alone uses; read it when you work there.

## Comments

Doc and inline comments follow "Comments" in `CONTRIBUTING.md`: the first
sentence by kind, "module" and "plugin" as it defines them, Payload's
terms, no file headers, no history and no plans, wrapped at 80.
`pnpm check` runs `tools/scripts/check-comments.mjs`.

Write comments, test titles and docs with plain punctuation: commas, colons
and full stops.

## Names

Names follow "Names" in `CONTRIBUTING.md`: a function is a verb and its
object, one verb for one meaning from its table, no articles, no
shorthand, and a file named for its main export in kebab-case.
`pnpm check` runs `tools/scripts/check-file-names.mjs`.

## Commits

Follow the commit rules in
[CONTRIBUTING.md](CONTRIBUTING.md#commit-messages). Squash your working
commits into logical ones and rebase on `main` before you hand work in.

Do not push, tag or release; those are the maintainer's.
