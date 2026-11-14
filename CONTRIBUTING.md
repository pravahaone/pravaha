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

Keep a pull request to one change, and say in its description what you ran.

## The starter's migration

`apps/starter` is a reference app, not one to run in production. It keeps a
single migration, and a change to its schema regenerates it: run
`pnpm starter payload migrate:regenerate` and commit the result with the
change. `pnpm check` fails until you do. A real site keeps its own
migrations and adds to them.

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
4. Push the commit and the tag: `git push origin main v0.3.0`.
5. Run the `release` workflow with the tag, from the Actions tab or with
   `gh workflow run release.yml -f tag=v0.3.0`. It runs every tier of the
   test workflow on the tag, then builds and creates the GitHub release with
   generated notes.

Nothing here is published to npm: every package is private. When one
becomes public, it takes the plugins' staged flow, behind a protected
`release` environment.

## AI tools

The AI policy at <https://github.com/pravahaone/.github> applies to every
contribution.

## Security

Do not report a vulnerability in an issue. The security policy at
<https://github.com/pravahaone/.github> says how.
