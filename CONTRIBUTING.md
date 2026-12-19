# Contributing to Pravaha

This file says how to set up, where a change belongs, what a pull request
must pass and how a release is cut.

## Set up

You need Node and pnpm at the versions `.node-version` and the root
`package.json` name, and a PostgreSQL server for the app.

```shell
git clone --recurse-submodules https://github.com/pravahaone/pravaha.git
cd pravaha
pnpm install
```

The plugins are a repository of their own,
[payload-plugins](https://github.com/pravahaone/payload-plugins), mounted
at `plugins/` as a git submodule. In a clone made without
`--recurse-submodules`, run `git submodule update --init` before
`pnpm install`.
Run pnpm from the root: pnpm started inside `plugins/` would install it as
a workspace of its own, so the plugins' install stops there with a line
saying so.

## Where a change belongs

- In a plugin, in the payload-plugins repository, when any Payload app
  could use it: a collection, a field, an endpoint, an option. A plugin
  never imports from this repository.
- In the platform, here, when it is about putting plugins together into a
  site: the config that assembles them, the pages, the theme and the
  reference app.

A change that needs both is two pull requests. The plugin's goes first.
The one here then moves `plugins/` to the merged commit, in a commit of its
own (`build: take the plugins at …`), and builds on it.

## Before a pull request

```shell
pnpm check
pnpm test:unit
```

`pnpm check` runs the type check, lint, the format check and the
repository's own checks; `pnpm format` fixes what the format check reports.
`.github/workflows/test.yml` runs both on every pull request, and the tests
that need a database after them.

`.github/workflows/upstream.yml` runs the same suites once a day against
what a release does not take yet: Payload's newest canary in one leg, and
the newest releases of every other dependency, with the vitest
prerelease, in the other (`plugins/tools/scripts/upstream.mjs`). It changes
nothing in the repository and runs on no pull request; a failure there is
a warning of what the next update will need, not a reason to hold a merge.

Keep a pull request to one change, and say in its description what you ran.

## The starter's migration

`apps/starter` is a reference app, not one to run in production. It keeps a
single migration, and a change to its schema regenerates it: run
`pnpm starter payload migrate:regenerate` and commit the result with the
change. `pnpm check` fails until you do. A real site keeps its own
migrations and adds to them.

## Adding a language

The platform ships English and Spanish, and its strings live in the
plugins: add a language there, as the plugins' `CONTRIBUTING.md` says,
for each plugin. The platform's own admin panel strings are
`packages/core/src/translations/languages/<code>.ts`, shaped as `es.ts`,
imported and added to `translations` in
`packages/core/src/translations/index.ts`. Nothing else names a language:
`pnpm check` runs `tools/scripts/check-locales.mjs`, which holds every
language present to English (the same keys, the same placeholders,
messages that compile, and no copy of English).

A site adds a language of its own without changing the platform, as the
docs' [Add a language](apps/docs/content/docs/languages.mdx) page says.

## Comments

A doc comment is read by a developer who knows Payload, has never seen
this repository, and meets it in an editor hover or in the API reference.
Both show the first sentence first, so it stands on its own.

- **The first sentence, by kind.** A constant, type, collection or field
  config, block, endpoint or component opens with a noun phrase ("The
  `locations` collection, for …"). A function, React hook or Payload hook
  opens with a verb in the third person ("Returns the main location, or
  null when there is none."). An option property is a noun phrase, or
  "Whether …" for a boolean or a permission.
- **Names.** "Module" for a plugin together with its pages; "plugin" only
  for Payload's plugin object.
- **Terms.** Payload's terms as Payload uses them. A term of this
  repository is defined in a clause the first time a file uses it, or
  linked with `{@link Name}`. An option's value is written as the option
  ("when `pages` is `'module'`"), never as a nickname for it.
- **Order.** The first sentence; when it applies; what the caller must
  know (when it returns null or throws, whether it reads with
  `overrideAccess`, its side effects); then the reason for a choice that
  is not obvious, in one sentence. No history, nothing on what other files
  do with it, no fact twice, no restating the name.
- **Tags.** `@default` on every optional option property that has a
  default, and a comment of its own on each nested property. `@example`
  on a plugin function and on any export whose call is not obvious.
  `{@link}` for terms, `@see` for a Payload docs page, `@deprecated` with
  the replacement. No `@returns` and no `@internal`; `@param` only for a
  positional argument whose name and type do not say what it is.
- **Length.** One line where it can be, and at most four lines of prose
  after the first sentence. Longer only for a contract, an invariant the
  code keeps or a trap, each in a paragraph of its own.
- **Inline comments** say only what the code cannot show (a trap, an
  order that matters, a rule from an outside specification), in one or
  two lines, with the reason. A tool's marker (`// server-strings:` and
  the like) keeps its form.
- **No file headers.** An entry file that needs a description gets a doc
  comment with `@packageDocumentation`.
- **Width and words.** Wrap at 80 columns, as the code is. Use the words a
  developer outside this project uses, with no shorthand of ours and no
  figure of speech: "A failed or missing check never stops a save."
- **What the code does now.** A comment says what the thing is, how it
  behaves and what its caller must know. A product decision, a plan, a
  promise or what the thing is not has no place in it; a fact behind such
  a sentence that a developer can use goes once into the module's page in
  `apps/docs`.

The test for each comment: would a developer who has never seen this
repository, reading only this comment in an editor hover, know what the
thing is and when to use it?

A comment in `pnpm-workspace.yaml` is at most two lines. It says why its
line differs from the default or the latest version, and what would let
it go, with a link where an upstream issue exists; the rules it departs
from are under [Dependencies](#dependencies).

`pnpm check` runs `tools/scripts/check-comments.mjs`, which reports a
comment that carries history (an issue number, a date, a path into a
`docs` folder) and a file of 50 lines or more whose comment lines are
more than 30 % of its non-blank lines. `options.ts` and `types.ts` are
not counted: each of their properties carries a doc comment. Nor is
`packages/core/src/config/define.ts`, the schema the configuration
reference is built from.

## Names

A name is read by a developer who knows Payload, has never seen this
repository, and meets it in a stack trace or an import.

1. A function is named for what it does: a verb and its object. Not a
   sentence, a condition or a noun phrase.
2. No article (`a`, `an`, `the`) in a name.
3. One verb for one meaning, from the table below.
4. A field's `validate` function says what it validates
   (`validateWholeAmount`). A function that answers yes or no starts with
   `is`, `has`, `can`, `should` or `needs`.
5. One thing has one name in every package, and two names in one file
   differ by more than an article or one letter.
6. No shorthand of this project and no figure of speech.
7. A file is named for its main export, in kebab-case.
8. A function that returns a value read from its argument is `get…`,
   never `…Of`: `getTimeZone(location)`, not `timeZoneOf(location)`.

The rules hold for helpers in tests, `tools/`, scripts and workflows too.
A test's title is a sentence, not a name.

| Meaning                                                | Verb                                        |
| ------------------------------------------------------ | ------------------------------------------- |
| Writes a value onto the document being saved           | `set…`                                      |
| Rewrites a value into its stored form                  | `normalize…`                                |
| Keeps two places equal                                 | `sync…`                                     |
| Stops an operation by throwing, naming what must hold  | `assert…` (`assertNoRegistrations`)         |
| Returns a value or throws                              | `require…`                                  |
| Makes something true by writing                        | `ensure…`                                   |
| Takes a database row lock, and nothing else            | `lock…`                                     |
| Tells a person                                         | `send…`                                     |
| Writes down what happened                              | `record…`                                   |
| Loads documents from the database                      | `get…`                                      |
| Searches a structure it is given, and may find nothing | `find…`                                     |
| Fetches from the browser                               | `fetch…`                                    |
| Answers whether the request's user may do something    | `can…`                                      |
| Drops a cached page                                    | `revalidate…`                               |
| Queues a job                                           | `queue…`                                    |
| Returns a value read from its argument                 | `get…`                                      |
| Builds something new                                   | `build…` or `create…`                       |
| Makes a collection                                     | `create<Things>Collection`                  |
| Reads a plugin's options or loads its messages         | `get<Plugin>Options`, `get<Plugin>Messages` |
| Builds a path                                          | `build<Thing>Path`                          |

A field factory keeps its noun, and a permission's key in an `access`
option is not a function's name: both stay as they are.

`pnpm check` runs `tools/scripts/check-file-names.mjs`, which holds every
file and directory a package or the app ships to kebab-case.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), as
Payload writes them. `commitlint.config.ts` has the rules and CI checks
every commit of a pull request against it.

- The header is `type(scope): subject`, at most 72 characters. The subject
  starts with a lower-case imperative verb and has no full stop.
- The types are `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`,
  `ci` and `chore`. `!` before the colon marks a breaking change.
- The scope is the bare name of the folder the commit changes. A commit
  that spans folders has none.
- The body is plain sentences on what the commit adds and why, wrapped
  at 72.

```text
fix(starter): keep the locale when a visitor signs out

Signing out sent everyone to the default language's home page. It
now returns to the home page of the language the visitor was reading.
```

## Dependencies

`pnpm-workspace.yaml` holds the rules below; its comments say only why one
line differs from them.

- **One place for a version.** Every version is in the catalog and a
  workspace names it `catalog:`. `catalogMode: strict` makes `pnpm add`
  take the catalog's version. A plugin's peer ranges are in the `peers`
  catalog, each written once.
- **Ranges.** A caret range by default. Exact where a bump must be read
  before it is taken: a 0.x package, a prerelease, the formatter and the
  linters (a bump changes what the tree is held to), a library Payload
  also depends on (at Payload's version, so the workspace has one copy),
  and a library two workspaces share.
- **Payload and Better Auth.** Payload and its packages are pinned to one
  prerelease build: a beta, or an `internal` build of `main` when one
  carries a fix needed before the next beta. Better Auth and its Payload
  adapter are pinned exactly and move together.
- **A new release waits a day** (`minimumReleaseAge`), since most
  compromised releases are pulled within hours. The setting is strict: a
  range no aged version satisfies fails the install. Payload, its plugins
  and shadcn are exempt by name, pinned exactly and read before they are
  taken, so a release a plugin needs can be taken the day it ships. Any
  other package that must move on release day is exempted at an exact
  version; pnpm drops the exemption once the lockfile no longer resolves
  it.
- **Trust.** A version published with weaker trust evidence than an
  earlier one (it had provenance and now has none) is refused while it is
  under thirty days old (`trustPolicy`). An exemption is pinned to an exact
  version and pruned in the same way.
- **Install scripts** run only for the packages under `permissions`; the
  agent skills a package ships are declined.
- **Patches.** A file under `patches/` is keyed to the exact version it
  patches. A site that installs the published packages carries the same
  patches in its own root, as pnpm reads them only there.

## Releasing

A release is the maintainer's to cut. The repository has one version,
carried by the root manifest and every package.

1. Release the plugins first, in their repository, at the same version.
2. Move `plugins/` to that tag and commit it:

   ```shell
   git -C plugins fetch --tags
   git -C plugins checkout v0.3.0
   git commit -m "build: take the plugins at v0.3.0" plugins
   ```

3. Run `pnpm release 0.3.0`. The script refuses a working tree with
   changes, a version that is not greater than the current one, and
   plugins that are not at the tag. It sets the version, commits
   `chore(release): v0.3.0` and tags the commit `v0.3.0`. It pushes
   nothing.
4. Push the commit and the tag: `git push origin main v0.3.0`. The pushed
   tag starts the `release` workflow. It runs every tier of the test
   workflow on the tag, then builds, packs every package that is not
   private, lists what each tarball holds and keeps the tarballs with the
   run, stages on npm every package that npm already holds, and creates
   the GitHub release as a draft with generated notes.
5. Approve the staged packages on npmjs.com ("Staged Packages"), or one at
   a time with `npm stage approve <stage-id>`. Either asks for your second
   factor.
6. Publish the draft release on GitHub.

The five packages under `packages/` are published to npm at the
repository's one version, after the plugins. Each is packed with
`pnpm pack` and staged, as the plugins are, behind a protected `release`
environment. The apps and the tools are private.

The workflow stages only where the repository's variable `NPM_PUBLISH` is
`true`: without it the run is a dry run that names what it would stage. A
package that is not on npm yet has no trusted publisher, so the workflow
stages nothing for it and says so; a maintainer publishes its first
version by hand, as the plugins' `CONTRIBUTING.md` says. To run a release
again, start the workflow by hand on the tag
(`gh workflow run release.yml --ref v0.3.0`). A run on a branch releases
nothing.

## AI tools

The AI policy at <https://github.com/pravahaone/.github> applies to every
contribution.

## Security

Do not report a vulnerability in an issue. The security policy at
<https://github.com/pravahaone/.github> says how.
