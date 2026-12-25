# Contributing to Pravaha

This file says how to set up, where a change belongs, what a pull request
must pass and how a release is cut.

## Set up

You need Node and pnpm at the versions `.node-version` and the root
`package.json` name, and a PostgreSQL server for the app.

```shell
git clone https://github.com/pravahaone/pravaha.git
cd pravaha
pnpm install
```

The plugins are a repository of their own,
[payload-plugins](https://github.com/pravahaone/payload-plugins). Their
packages (`@pravahaone/payload-*` and `@pravahaone/shared`) are installed
here from npm, as that repository publishes them, at the versions the
lockfile holds. `pnpm install` needs nothing else.

## Where a change belongs

- In a plugin, in the payload-plugins repository, when any Payload app
  could use it: a collection, a field, an endpoint, an option. A plugin
  never imports from this repository.
- In the platform, here, when it is about putting plugins together into a
  site: the config that assembles them, the pages, the theme and the
  reference app.

A change that needs both is two pull requests. The plugin's goes first.
The one here takes the plugins at the version that holds it, in the
manifests and the lockfile, in a commit of its own
(`build(deps): take the plugins at <version>`), and builds on it.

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
prerelease, in the other (`tools/scripts/upstream.mjs`). It changes
nothing in the repository and runs on no pull request; a failure there is
a warning of what the next update will need, not a reason to hold a merge.

Keep a pull request to one piece of work (see
[Commit messages](#commit-messages)), and say in its description what you
ran.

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

Write comments, test titles and docs with plain punctuation: commas, colons
and full stops.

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
9. Name a global that is a region of the page after the region: `header`,
   `footer`. Name a global that only holds values for other parts to read
   after what the values describe: `site-identity`.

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
- The scope is the bare name of the folder the commit changes. Give one
  whenever the commit is one folder's. A commit that spans folders has
  none.
- The subject says what a site or its people can do, or what now happens,
  in plain words. The name of an option or variable goes in the body.
- The body is two to five plain lines on what was decided and why, wrapped
  at 72. It does not list files, steps or what was tested. A commit that
  joins small changes of one package lists them, one line each.
- A breaking change says what a site must do in a `BREAKING CHANGE:`
  footer.
- A message has no `@` before a name (an npm scope included), no `#`
  before a number and no address at `github.com`, because GitHub notifies
  people or adds links for each of them, in every fork.

```text
fix(starter): keep the locale when a visitor signs out

Signing out sent everyone to the default language's home page. It
now returns to the home page of the language the visitor was reading.
```

A commit is one logical change.

- Do not weave unrelated things into one commit. A feature and a bug you
  fixed on the way are two commits, and usually two pull requests. A
  reader should be able to say in one sentence what a commit is for.
- A pull request is one piece of work: a feature, a fix, a rename. It may
  hold several commits when the piece has several logical steps, for
  example a refactor that prepares a feature, and then the feature.
- A pull request does not hold the trail of how you got there. Commit as
  often as you like on your branch. Before you open the pull request,
  squash "wip", "fix typo" and "address review" commits into the commit
  they belong to, and rebase on `main`.
- Do not split one piece into many small commits or many small pull
  requests either. A commit that cannot be understood without the next
  one belongs to it.
- Write the message of a squashed commit new and in full, for the whole
  change, as if it had been made in one go. Do not keep the first
  commit's subject, list the steps, or tell the order the work went in.
- A change that completes or corrects a commit that is not released yet
  goes into that commit, and no commit takes back an earlier one. Small
  fixes to one package may share a commit when one header names them.
- What belongs together lands together: a test with the code it tests; a
  generated file (types, import map, registry) with the change that makes
  it stale; the lockfile with the dependency change; in the platform, the
  plugins' new version in a commit of its own, before the code that needs
  it. Docs that describe a change are in that change's commit.
- The last commit of a pull request passes the install, the type check,
  lint, the format check and the unit tests. Keep each commit before it
  passing too where you can.
- A pull request is rebased on `main` before it is merged, and is merged
  with a merge commit. So `main` reads as one merge for each pull
  request, with that pull request's commits beneath it.
- Do not merge `main` into your branch, and leave no `fixup!`, `squash!`
  or `amend!` commit in it: rebase, and squash them first.

This is a semi-linear history: see "Merge commit with semi-linear
history" in GitLab's
[merge methods](https://docs.gitlab.com/user/project/merge_requests/methods/).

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
  a library two workspaces share, and the platform's own packages and
  plugins (each names the others at one exact version, `workspace:*`
  inside the workspace, so a site holds one copy of each).
- **Payload and Better Auth.** Payload and its packages are pinned to one
  prerelease build: a beta, or an `internal` build of `main` when one
  carries a fix needed before the next beta. Better Auth and its Payload
  adapter are pinned exactly and move together.
- **A new release waits a day** (`minimumReleaseAge`), since most
  compromised releases are pulled within hours. The setting is strict: a
  range no aged version satisfies fails the install. Payload, its plugins
  and shadcn are exempt by name, pinned exactly and read before they are
  taken, so a release a plugin needs can be taken the day it ships. The
  plugins of payload-plugins (`@pravahaone/*`) are exempt too, so that a
  release here can take theirs of the same day. Any other package that
  must move on release day is exempted at an exact version; pnpm drops
  the exemption once the lockfile no longer resolves it.
- **Trust.** A version published with weaker trust evidence than an
  earlier one (it had provenance and now has none) is refused while it is
  under thirty days old (`trustPolicy`). An exemption is pinned to an exact
  version and pruned in the same way.
- **Install scripts** run only for the packages under `permissions`; the
  agent skills a package ships are declined.
- **Patches.** A file under `patches/` is keyed to the exact version it
  patches. A site that installs the published packages carries the same
  patches in its own root, as pnpm reads them only there.

### When better-auth-ui moves

`packages/next/src/profile/better-auth-ui/` holds a copy of each
registry item below, made by `tools/scripts/better-auth-ui.mjs --sync`
and held to its lock by `pnpm check`. After a bump, make the copies
again and run the test named with each item. An item with no test is
tried by hand. The copies are in `components/auth/` of that folder, our
own files in `packages/next/src/profile/`, browser tests in
`apps/starter/test/e2e/` and unit tests in
`packages/next/test/profile/`. The plugins' `CONTRIBUTING.md` lists what
to check again when Better Auth itself moves.

The items:

- `auth-provider` and `auth`, the frame of every sign-in screen: no test
  of their own. `login-form.e2e.spec.ts`, "typing real credentials into
  the real form signs a member in", passes through both.
- `sign-in`: `login-form.e2e.spec.ts`, "typing real credentials into the
  real form signs a member in".
- `sign-up`: `login-form.e2e.spec.ts`, "the sign-up form asks for names
  and the terms".
- `forgot-password`, `reset-password`, `verify-email` and `email-otp`:
  no test types into them. `sign-in-frame.e2e.spec.ts` draws every
  sign-in screen and presses nothing.
- `magic-link`: `mailbox-only-app.e2e.spec.ts`, "signs out and comes
  back in with the emailed link".
- `two-factor`, the card: `account-security.e2e.spec.ts`, "a password
  member turns on two-factor through the card". The challenge:
  `login-form.e2e.spec.ts`, "a two-factor account is asked for its code,
  and the code signs it in".
- `passkey`: `passkey.e2e.spec.ts`, "added on the security tab signs the
  member in".
- `last-login-method`: no test.
- `change-password`: `password-changed-notice.e2e.spec.ts`, "changing
  the password on the Security tab mails the owner".
- `linked-accounts`: `linked-accounts.test.tsx`, "asks to drop the link
  of the row pressed: %i".
- `active-sessions`: no test presses it.
- The profile card, `settings/account/user-profile.tsx`, which comes
  with the items: `profile-saves.e2e.spec.ts`, "is kept the sixth time a
  member fixes their name in one sitting".

Files of ours that steer a copied part:

- `account/security-client.tsx` hides the second button of the
  two-factor and passkey cards. `account-security.e2e.spec.ts`, "a
  password member turns on two-factor through the card".
- `auth-ui/auth-ui-provider.tsx`, `buildAuthPlugins`, chooses the
  library's plugins and their options. `auth-plugins.test.ts`, "are left
  off the sign-up form, which keeps the one line to the link sign-up"
  and "follows what the server says of the account".
- `auth-ui/auth-ui-provider.tsx`, `navigate`, keeps a redirect on the
  site. `login-form.e2e.spec.ts`, "a `?redirectTo=` off the site lands
  on the site instead".
- `auth-ui/profile-auth-plugin.tsx` puts our second-step view ahead of
  the library's. `auth-plugins.test.ts`, "draws the second-step page,
  ahead of the library two-factor plugin".
- `auth-ui/second-step-view.tsx` hands the server's methods to the
  library's challenge. `second-step-page.e2e.spec.ts`, "shows an app
  account its code box and the backup switch, and the code signs in by
  keyboard".
- `auth-ui/auth-locale.ts` lays our wording over the library's.
  `auth-ui-locale.test.ts`, "take profile’s and the site’s wording over
  the pack’s, with the library’s placeholders".
- `auth-ui/use-name-fields.tsx` gives the name fields a select that can
  be left unset. `account-nudges.e2e.spec.ts`, "the name step goes to
  the profile card, where the name parts and the name shown are saved".
- `auth-ui/current-user-sync.tsx` reads the account again after a change
  the library made. `account-security.e2e.spec.ts`, "a password member
  turns on two-factor through the card".
- `account/new-app-setup.tsx`, `shouldShowTwoFactorCard`, says when the
  library's two-factor card is drawn. `new-app-setup.test.ts`, "is not
  drawn for an account with no password and two-step off".
- `account/turn-off-two-factor-form.tsx` stands in for the library's
  form, which asks the password alone. `account-security.e2e.spec.ts`, "a
  member turns two-factor off with a code, and the page says so".
- `account/current-session-line.tsx` adds the sign-in time to the
  sessions card. `account-security.e2e.spec.ts`, "shows when the session
  signed in in the account's zone".
- `auth/auth-error-client.tsx` words `account_not_linked` for this site.
  `auth-error-client.test.tsx`, "points a member's own account not yet
  connected to the Security tab".

## Releasing

A release is the maintainer's to cut. The repository has one version,
carried by the root manifest and every package. The plugins are released
first, at the same version, and their packed files are the ones that are
tested here and then published.

1. In the plugins' repository, cut the release and pack every package once,
   as its `CONTRIBUTING.md` says ("Releasing"). Keep the packed files.
2. Take the plugins at that version, before npm serves them. Set every
   range for a plugin (`@pravahaone/payload-*` and `@pravahaone/shared`) in
   `packages/core`, `packages/next` and `apps/starter` to exactly
   `<version>`, with no caret. Serve the packed files, unchanged, from a
   registry on your own machine, and name it for this scope
   (`@pravahaone:registry=<address>`) in an npmrc outside the repository.
   Then make the lockfile:

   ```shell
   NPM_CONFIG_USERCONFIG=<that npmrc> pnpm install
   git commit -m "build(deps): take the plugins at <version>" packages apps pnpm-lock.yaml
   ```

   The lockfile then holds the integrity of the very files that will be
   published. Check that it holds no address of your machine.

3. Run `pnpm release <version>`. The script refuses a working tree with
   changes, a version that is not greater than the current one, and
   plugins that are not taken at that version: a range that is not
   exactly `<version>`, or a lockfile that installs another or takes a
   plugin from a registry other than npm. In a clone that had the plugins as a
   submodule, delete the leftover `plugins/` folder first; the script
   names it. It sets the version, commits `chore(release): v<version>` and
   tags the commit `v<version>`. It pushes nothing.
4. Build and pack every package under `packages/` once, at that commit,
   and test the packed files. Check that the repository's variable
   `NPM_PUBLISH` is not `true`. Publish the plugins by hand from their
   packed files, then the platform's packages from theirs:
   `npm publish <tarball> --access public`.
5. Push each repository's commit and tag, the plugins' first:
   `git push origin main v<version>`. The pushed tag starts the `release`
   workflow. It runs every tier of the test workflow on the tag, with the
   plugins from npm, creates the GitHub release as a draft with generated
   notes, and publishes the documentation site at that tag to GitHub
   Pages. The `docs` workflow publishes a tag's guides again by hand.
6. Publish the draft release on GitHub.

The apps and the tools are private and are not published.

The workflow also builds and packs every package that is not private,
lists what each tarball holds and keeps the tarballs with the run. It
stages them on npm only where the repository's variable `NPM_PUBLISH` is
`true`; without it the run names what it would stage. The variable must
not be `true` for a version that is published by hand. The plugins'
`CONTRIBUTING.md` says how staged packages are approved. To run a release
again, start the workflow by hand on the tag
(`gh workflow run release.yml --ref v<version>`). A run on a branch releases
nothing.

npm does three things that a maintainer meets on the day of a release:

- A new package also shows a version `0.0.0-stage`. It is npm's own
  placeholder for a first publish: it is empty, and no range here
  matches it. To see that a version is published, ask for that exact
  version.
- A first publish is not visible at once. The registry can answer 404
  for some minutes after `npm publish` reports the version, so ask for
  the exact version (`npm view @pravahaone/shared@<version> version`) until
  it answers, and only then push the tag: the workflow installs the
  plugins from npm.
- A sign-in (`npm login`) lasts two hours. Sign in again before you
  publish by hand.

## AI tools

The AI policy at <https://github.com/pravahaone/.github> applies to every
contribution.

## Security

Do not report a vulnerability in an issue. The security policy at
<https://github.com/pravahaone/.github> says how.
