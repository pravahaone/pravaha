# @pravahaone/core

Pravaha's composing layer: `defineConfig`, which validates a site's
`pravaha.config.ts`; the typed environment readers and the boot report;
and `pravaha()`, the Payload plugin that installs what every site
has (the grants on profile's users, the media library, the `meta`
global, localization, storage, the deny-by-default access floor, the job
queue's access rule, the CLI commands), and keeps the registry every
feature module registers with. Beside it: the capability checks, the
address and phone fields, and the client-safe helpers and React pieces
those fields need.

## Install

The package is private to the workspace and not published; a package
lists it as `"@pravahaone/core": "workspace:*"`. It depends on
`@pravahaone/theme` (the identities and palettes `theme` accepts, the color
schemes a user may prefer, the scheme the captcha widget follows) and on
`@pravahaone/ui` (the button styling of `DirectionsLink`). `payload` is a
peer, in the range `peerDependencies` names; `next` and `react` are
optional peers, needed by the cache helpers and the React, client and
admin entries.

## Use

A site's `pravaha.config.ts` exports
`defineConfig({ site, currency, theme, access })`, and
`payload.config.ts` hands the result to `pravaha()`:

```ts
import { buildConfig } from 'payload'

import { defaultEditor } from '@pravahaone/core/editor'
import { pravaha } from '@pravahaone/core/plugin'

import config from './pravaha.config'

export default buildConfig({
  // ...
  editor: defaultEditor({ linkCollections: ['pages', 'posts'] }),
  plugins: [
    ...pravaha(config, { media: { staticDir: 'public/media' } }),
    // ...every module
  ],
})
```

`defineConfig` throws on an unknown key or an invalid value, so a
misspelled setting never falls back to a default. `pravaha()` has
`order: PLUGIN_ORDER.platform` (-100) and runs before every module
whatever its place in `plugins`. Every module declares its own band of
`PLUGIN_ORDER` (`@pravahaone/core/plugin`), so a site lists them in any
order; a plugin of the site's own that extends a module's collection
declares an `order` above that module's band, since one with none runs at
0, beside content. At boot it logs the configuration report,
stops when a role grants a capability no module declared or
`access.roles` names a role none declares, reports deny-by-default access, and grants
`core:superuser` to the existing accounts named in
`BOOTSTRAP_ADMIN_EMAILS` whose address is verified.

## Options

`pravaha.config.ts`, through `defineConfig`:

| Option                                          | Type                        | Default              | What it is                                                                                                                     |
| ----------------------------------------------- | --------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `site.locales`                                  | `{ code, label, badge? }[]` | required             | The languages content is authored in, in display order.                                                                        |
| `site.defaultLocale`                            | `string`                    | required             | The language content falls back to; one of `site.locales`.                                                                     |
| `site.reservedPaths`                            | `string[]`                  | `[]`                 | Site paths the site's own routes occupy, so no module and no editor can take them.                                             |
| `site.crawlers.refuseTraining`                  | `boolean`                   | `false`              | Whether `robots.txt` asks the model-training crawlers to stay away; search crawlers are always welcome.                        |
| `currency`                                      | `string`                    | `'USD'`              | The site's currency, a three-letter ISO 4217 code, which the site passes to every module that takes money.                     |
| `theme.identity`, `theme.palette`               | `Identity`, `Palette`       | the theme's defaults | The look, from `@pravahaone/theme`'s registry.                                                                                 |
| `theme.seasons`                                 | `{ from, to, palette }[]`   | none                 | Palette windows, `MM-DD`, that override `palette` while open.                                                                  |
| `access.roles`                                  | `Record<string, boolean>`   | `{}`                 | Preset roles switched on or off by `<module>:<role>`.                                                                          |
| `access.enforceTwoFactor`                       | `boolean`                   | on in production     | Whether a role that asks for two-step verification grants nothing until its holder enrolls. `ENFORCE_TWO_FACTOR` overrides it. |
| `access.floor`                                  | `'refuse' \| 'report'`      | `'refuse'`           | The deny-by-default floor: refuse, or refuse nothing and log what it would have refused.                                       |
| `access.agents.write`, `access.agents.read`     | `string[]`                  | `[]`                 | Collections an AI agent (MCP) may draft in, and those it may only read, as its person; none keeps agents off.                  |
| `access.agents.publish`, `access.agents.delete` | `string[]`                  | `[]`                 | Collections of `write` where an agent may also publish, or delete, where its person may.                                       |

`pravaha(config, options)` returns two plugins, spread into `plugins`: one
that runs before every module and one that closes after all of them, where
the storage adapters, the alt-text plugin and the deny-by-default survey see every
collection the modules added. It takes what the config file cannot
hold: `media.staticDir`, where uploads land when no storage adapter claims
them, and `storage`, the site's storage adapters. Core imports no
storage provider: as in Payload's templates, the site makes its
adapters (`s3Storage`, `vercelBlobStorage` or any other) and passes
`storage: { adapters, replaceObject }`. `adapters` is given the slugs of
every upload collection the modules registered, public and private, once
they all have; `replaceObject` writes a cleaned image over a direct
upload's object, and a collection takes direct uploads only with it. The
starter's `src/adapters/storage.ts` picks S3 or Vercel Blob by
`STORAGE_PROVIDER` (`storageSettings()`), which the scaffold copies.
Collections no adapter keeps get the storage columns all the same, so the
schema does not depend on the provider.

## The registry

`pravaha()` keeps a registry on `config.custom.pravaha`; a module hands
the platform what it contributes through `@pravahaone/core/plugin`, without
importing the module that reads it. A call where `pravaha()` has not run
throws.

| Function                                | What a module declares                                                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `registerCapabilities`, `registerRoles` | The capabilities its checks name (`<module>.<act>`) and the roles that bundle them (`<module>:<role>`), each with a description. A capability declared with `audience: { label }` is also a group a record can be walled to.                                       |
| `registerDefaultAccess`                 | Its collections and globals to deny-by-default access: `public-read`, `account-owned` or `staff`. A collection nobody registers is the superuser's alone.                                                                                                          |
| `reservePaths`, `registerAccountNav`    | The site paths it mounts, and its entries in the signed-in navigation. Two owners of one path stop the boot.                                                                                                                                                       |
| `registerUploads`                       | Its upload collections, public or private, for the storage adapters; those whose images carry alt text through the alt-text plugin, and the capabilities of whoever may ask for it to be generated. A private collection's files are answered `private, no-store`. |
| `registerDescribers`                    | Its environment domains, for the boot report and `payload config:show`.                                                                                                                                                                                            |
| `registerAfterPlugins`                  | A step to run once every plugin has run.                                                                                                                                                                                                                           |

Beside them: `pravahaConfigOf(payload)`. A plugin's overrides of its own
collections are its own (`({ defaultCollection }) => …`, as Payload's
ecommerce plugin takes them), and so are its additions to another's: it
maps `config.collections` to a copy that carries them, as Payload's seo
and nested-docs plugins do.

## Subpaths

| Import                            | Runs in | Holds                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/core`                | either  | `defineConfig` and its types, the platform locales and their helpers, the timezone list, the slugs of what `pravaha()` installs                                                                                                                                                                                                                            |
| `@pravahaone/core/plugin`         | server  | `pravaha()`, the registry and every function above, `holdersOf`, `roleHolders`                                                                                                                                                                                                                                                                             |
| `@pravahaone/core/access`         | server  | `userCan`, `userCanAll`, `userCanAny`, `can`, `canFieldLevel`, the declared-rule helpers (`capabilityAccess`, `ownerAccess`, `publishedAccess`, `publicAccess`), `permissionHelpers`, `fromRoles`, `audiencesByRoles`, `published` and `publishedWhere`, `CORE_CAPABILITIES`, `CORE_ROLES`                                                                 |
| `@pravahaone/core/access/testing` | server  | Role declarations and users with grants, for a module's suites                                                                                                                                                                                                                                                                                             |
| `@pravahaone/core/env`            | server  | The typed readers (`serverUrl`, `absoluteUrl`, `panelUrl`, `cronSecret`, `storageSettings`, `altTextSettings`, `defaultCountry`, `enforceTwoFactor`), the parsers a site's config reads its variables with (`envBoolean`, `envCount`, `envList`, `envNumber`, `envRedirectPath`, `envZone`), their describers and profile's, `resolveEntry` and the report |
| `@pravahaone/core/config`         | either  | The configuration schema, the source of the generated configuration reference                                                                                                                                                                                                                                                                              |
| `@pravahaone/core/fields`         | either  | `deepMerge`                                                                                                                                                                                                                                                                                                                                                |
| `@pravahaone/core/lib`            | either  | Pure helpers: address rules and map links, the country list, phone display, `refusalMessage`, `jsonLdScript`                                                                                                                                                                                                                                               |
| `@pravahaone/core/react`          | browser | `PostalAddress`, `PhoneLinks`, `DirectionsLink`, `PaymentWays`, `useAddressFormat`, `Turnstile`, `useCurrentUser` with `CURRENT_USER_KEY`, `currentUserCan`                                                                                                                                                                                                |
| `@pravahaone/core/client`         | admin   | The address, phone and grant components the fields reference by import-map path                                                                                                                                                                                                                                                                            |
| `@pravahaone/core/admin`          | admin   | The Roles view, its nav link, the role dashboard and the grant field, server components                                                                                                                                                                                                                                                                    |
| `@pravahaone/core/editor`         | server  | `defaultEditor({ linkCollections })`, the site-wide Lexical editor                                                                                                                                                                                                                                                                                         |
| `@pravahaone/core/hooks`          | server  | `populatePublishedAt`                                                                                                                                                                                                                                                                                                                                      |
| `@pravahaone/core/refusals`       | server  | `refuse` and `refusalResponse`: a refusal's English sentence with the message key a page words it by                                                                                                                                                                                                                                                       |
| `@pravahaone/core/api`            | either  | `browserZone`, the request wrapper (`api`, `send`, `read`, `docsOf`)                                                                                                                                                                                                                                                                                       |
| `@pravahaone/core/captcha`        | server  | `turnstileCaptcha({ origins, secretKey })`: Turnstile as the plugins take it, profile's Better Auth options and the others' `captcha.verify`; `verifyCaptcha`                                                                                                                                                                                              |
| `@pravahaone/core/db`             | server  | `lockRow`: a document's row, locked for the request's transaction                                                                                                                                                                                                                                                                                          |
| `@pravahaone/core/tokens`         | server  | `createToken`, `confirmationExpiry`: bearer tokens for links that act without a session; `safeEqual`: a presented secret compared in constant time                                                                                                                                                                                                         |
| `@pravahaone/core/agents`         | server  | `agents({ tools })`: Payload's MCP endpoint for an agent signed in as its person, by a Better Auth session, within `access.agents`                                                                                                                                                                                                                         |

Of these, what a plugin calls without the platform lives in
`@pravahaone/shared` and is re-exported here: the refusal helpers, the
request client, `formError`, `idOf`, `formatDateTime`, the zone helpers, the
server URL, the options store, `withTransaction` and the link tokens. A plugin made installable outside imports them
from `shared`.

## Boundary

Core is what a site needs with no website at all. Header, footer, link fields, search and redirects name
`pages` and `posts`, so they are `@pravahaone/payload-content`'s, and
`defaultEditor` takes its link collections as an argument for the same
reason. The account model and its `users` are `@pravahaone/payload-profile`'s; without it `pravaha()` makes a minimal `users` with
Payload's local sign-in so a core-only site boots. Delivery is `@pravahaone/payload-messaging`'s; the Stripe
rail, the payments inbox and the ways to pay are `@pravahaone/payload-payment`'s,
and so is the vocabulary every module's money is written in: the
payment-method list, `formatAmount` and `paymentEntriesField`.

Dependencies run one way: `@pravahaone/theme` and `@pravahaone/ui` below it
and the app above it. Core's adapters import each feature module's options,
roles and helpers, and wire a module only where the site lists its
plugin; no feature module imports core. A module adds to what another owns by
mapping it in the config, as Payload's plugins do. The root entry,
`./fields` and `./lib` reach client components and import nothing
server-only, which the client-boundary check holds.
`process.env` is read by the typed readers in `./env`; a read elsewhere
in the package counts against the package-boundary check's allowance,
which may only fall.

## Decisions

- Who may do what is declared in code: a check names a capability, a
  person holds roles, access is denied unless declared, and
  `core:superuser` is never granted from a request.
- Storage covers every upload collection a module registers, public or
  private, and `absoluteUrl()` is the one resolver of an upload's URL; the platform's locales are a constant here, of
  which a site picks its subset.
- A postal address follows its country; a server names a
  refusal by a message key and the page words it.

## Development

The package has no build step; every subpath resolves to `src/`. `pnpm
check` (types), `pnpm test:unit`, `pnpm test:int` (needs Postgres: the
`pravaha_core` database or `PRAVAHA_CORE_DATABASE_URL`).
`dev/payload.config.ts` is core with no module, which the integration
suite boots, `pnpm payload` runs the CLI against, and `pnpm
generate:types` types into `dev/payload-types.ts`, not committed.
