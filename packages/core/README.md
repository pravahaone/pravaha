# @pravahaone/core

The base every Pravaha site builds on. It holds `defineConfig`, which
checks a site's `pravaha.config.ts`, and `pravaha()`, the Payload plugin
that installs what every site has.

- `defineConfig`: the site's languages, time zone, country, currency,
  theme and access, checked at start-up
- `pravaha()`: the media library, the `site-identity` global, localization,
  storage, deny-by-default access, the job queue's access rule and the CLI
  commands
- Roles and capabilities that modules declare and sites switch on
- The environment readers and the boot report
- The registry each module records what it adds in
- Address and phone fields, and the React components they need
- `agents()`, Payload's MCP endpoint for a person's AI agent

## Install

```sh
pnpm add @pravahaone/core
```

It ships its TypeScript source, which the app's bundler compiles: the
scaffold lists it under `transpilePackages` in `next.config.ts`. The
`dev/` apps and the tests are not published.

- `payload` is a peer, in the range `peerDependencies` names. That is
  Payload 4, which is in beta: install `payload@beta`. Payload 3 does not
  fit.
- `next` and `react` are optional peers, needed by the cache helpers and
  the React, client and RSC entries.
- It depends on `@pravahaone/theme` (the identities, palettes and color
  schemes) and `@pravahaone/ui` (the button style of `DirectionsLink`).

## Use

`pravaha.config.ts` exports `defineConfig({ site, currency, theme, access })`,
and `payload.config.ts` passes the result to `pravaha()`:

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

`defineConfig` throws on an unknown key or a value it cannot use, so a
misspelled setting never falls back to a default.

`pravaha()` returns two plugins, spread into `plugins`. The first runs
before every module (`order: PLUGIN_ORDER.platform`, -100), wherever it is
in the list. The second runs after all of them, so the storage adapters,
the alt-text plugin and the deny-by-default check see every collection.

Each module declares its own `PLUGIN_ORDER` band, so a site lists them in
any order. A plugin of your own that extends a module's collection needs an
`order` above that module's band: with none, it runs at 0, beside content.

At start-up, `pravaha()`:

- logs the configuration report
- stops when a role grants a capability no module declared, or
  `access.roles` names a role no module declares
- reports deny-by-default access
- grants `core:superuser` to the accounts in `BOOTSTRAP_ADMIN_EMAILS`
  whose address is verified

## Options

`pravaha.config.ts`, through `defineConfig`. The docs' configuration
reference is generated from the same schema.

| Option                                          | Type                        | Default              | What it is                                                                                                                                                                      |
| ----------------------------------------------- | --------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site.locales`                                  | `{ code, label, badge? }[]` | required             | The languages content is authored in, in display order.                                                                                                                         |
| `site.defaultLocale`                            | `string`                    | required             | The language content falls back to; one of `site.locales`.                                                                                                                      |
| `site.timezone`                                 | `string`                    | required             | The site's own time zone, an IANA name such as `Europe/Dublin`.                                                                                                                 |
| `site.country`                                  | `string`                    | none                 | The site's country, a two-letter ISO 3166-1 code. With the page's language it decides how dates, numbers and amounts are written. A new address starts in it (`US` when unset). |
| `site.reservedPaths`                            | `string[]`                  | `[]`                 | Site paths the site's own routes occupy, so no module and no editor can take them.                                                                                              |
| `site.crawlers.refuseTraining`                  | `boolean`                   | `false`              | Whether `robots.txt` asks the model-training crawlers to stay away; search crawlers are always welcome.                                                                         |
| `currency`                                      | `string`                    | `'USD'`              | The site's currency, a three-letter ISO 4217 code. The site passes it to every module that takes money.                                                                         |
| `theme.identity`, `theme.palette`               | `Identity`, `Palette`       | the theme's defaults | The look, from `@pravahaone/theme`'s registry.                                                                                                                                  |
| `theme.seasons`                                 | `{ from, to, palette }[]`   | none                 | Palette windows, `MM-DD`, that override `palette` while open.                                                                                                                   |
| `theme.identities`, `theme.palettes`            | `object[]`                  | none                 | The site's own identities and palettes, declared beside the shipped ones.                                                                                                       |
| `access.roles`                                  | `Record<string, boolean>`   | `{}`                 | Preset roles switched on or off by `<module>:<role>`.                                                                                                                           |
| `access.enforceTwoFactor`                       | `boolean`                   | on in production     | Whether a role that asks for two-step verification grants nothing until its holder enrolls. `ENFORCE_TWO_FACTOR` overrides it.                                                  |
| `access.denyByDefault`                          | `'enforce' \| 'report'`     | `'enforce'`          | Deny-by-default access: refuse what no rule allows, or refuse nothing and log what it would have refused.                                                                       |
| `access.agents.write`, `access.agents.read`     | `string[]`                  | `[]`                 | Collections an AI agent (MCP) may draft in, and those it may only read, as its person; none keeps agents off.                                                                   |
| `access.agents.publish`, `access.agents.delete` | `string[]`                  | `[]`                 | Collections of `write` where an agent may also publish, or delete, where its person may.                                                                                        |

`pravaha(config, options)` takes what the config file cannot hold:

| Option            | What it is                                                                                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `disabled`        | Whether the platform adds only what shapes the database: its collections, global and fields, so the schema stays the same. It mounts no endpoint, command, start-up step or panel view of its own, and passes `disabled: true` to every module, each keeping what its own option keeps (their job tasks among them). Access rules stay. Default `false` |
| `media.staticDir` | Where uploads go when no storage adapter keeps them                                                                                                                                                                                                                                                                                                     |
| `storage`         | `{ adapters, replaceObject }`. `adapters` gets the slugs of every upload collection the modules registered, public and private. `replaceObject` writes a cleaned image over a direct upload's file. A collection takes direct uploads only when it is given                                                                                             |

Core imports no storage provider. As in Payload's templates, the site
makes its adapters (`s3Storage`, `vercelBlobStorage` or another). The
starter's `src/adapters/storage.ts` hands its storage libraries to
`siteStorage` (`@pravahaone/core/storage`), which picks one by
`STORAGE_PROVIDER`, and the scaffold copies that thin file. Collections no adapter
keeps still get the storage columns, so the schema does not depend on the
provider.

## The registry

`pravaha()` keeps a registry on `config.custom.pravaha`. A module records
what it adds through `@pravahaone/core/plugin`, without importing the
module that reads it. A call before `pravaha()` has run throws.

| Function                                | What a module declares                                                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `registerCapabilities`, `registerRoles` | The capabilities its checks name (`<module>.<act>`) and the roles that bundle them (`<module>:<role>`), each with a description. A capability declared with `audience: { label }` is also a group a record can be restricted to.                                   |
| `registerDefaultAccess`                 | Its collections and globals to deny-by-default access: `public-read`, `account-owned` or `staff`. A collection nobody registers is the superuser's alone.                                                                                                          |
| `reservePaths`, `registerAccountNav`    | The site paths it mounts, and its entries in the signed-in navigation. Two owners of one path stop the boot.                                                                                                                                                       |
| `registerUploads`                       | Its upload collections, public or private, for the storage adapters; those whose images carry alt text through the alt-text plugin, and the capabilities of whoever may ask for it to be generated. A private collection's files are answered `private, no-store`. |
| `registerDescribers`                    | Its environment domains, for the boot report and `payload config:show`.                                                                                                                                                                                            |
| `registerAfterPlugins`                  | A step to run once every plugin has run.                                                                                                                                                                                                                           |

`getPravahaConfig(payload)` reads the site's config. A plugin's overrides of
its own collections take `({ defaultCollection }) => …`, as Payload's
ecommerce plugin does. A plugin that adds to another's collection maps
`config.collections` to a copy that carries the addition, as Payload's SEO
and nested-docs plugins do.

## Subpaths

| Import                            | Runs in | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/core`                | either  | `defineConfig` and its types, the platform locales and their helpers, the timezone list, the slugs of what `pravaha()` installs                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `@pravahaone/core/plugin`         | server  | `pravaha()`, the registry and every function above, `createHolderRecipients`, `getRoleHolders`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@pravahaone/core/access`         | server  | `hasCapability`, `hasEveryCapability`, `hasAnyCapability`, `can`, `canFieldLevel`, the declared-rule helpers (`attachCapabilityDeclaration`, `attachOwnerDeclaration`, `attachPublishedDeclaration`, `attachPublicDeclaration`), `createPermissionHelpers`, `createRolePermissions`, `audiencesByRoles`, `published` and `buildPublishedWhere`, `CORE_CAPABILITIES`, `CORE_ROLES`                                                                                                                                                                                                     |
| `@pravahaone/core/access/testing` | server  | Role declarations and users with grants, for a module's suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@pravahaone/core/env`            | server  | The typed readers (`getServerUrl`, `getSiteUrl`, `getAbsoluteUrl`, `formatPanelUrl`, `getCronSecret`, `getStorageSettings`, `getAltTextSettings`, `shouldEnforceTwoFactor`, and a site's adapter settings: `postgresArgs`, `getEmailSettings`, `getBulkEmailSettings`, `getSmsSettings`, `getAppleWalletSettings`, `getGoogleWalletSettings`), the parsers a site's config reads its variables with (`parseEnvBoolean`, `parseEnvCount`, `parseEnvList`, `parseEnvNumber`, `parseEnvRedirectPath`, `parseEnvTimezone`), their describers and profile's, `resolveEntry` and the report |
| `@pravahaone/core/config`         | either  | The configuration schema, the source of the generated configuration reference                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `@pravahaone/core/fields`         | either  | `deepMerge`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `@pravahaone/core/lib`            | either  | Pure helpers: address rules and map links, the country list and `getDefaultCountry`, phone display, `formatRefusalMessage`, `serializeJsonLd`                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `@pravahaone/core/react`          | browser | `PostalAddress`, `PhoneLinks`, `DirectionsLink`, `PaymentWays`, `useAddressFormat`, `Turnstile`, `useCurrentUser` with `CURRENT_USER_KEY`, `hasListedCapability`                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@pravahaone/core/client`         | admin   | The address, phone and grant components the fields reference by import-map path                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `@pravahaone/core/rsc`            | admin   | The Roles view, its nav link, the role dashboard and the grant field, server components                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `@pravahaone/core/editor`         | server  | `defaultEditor({ linkCollections })`, the site-wide Lexical editor                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `@pravahaone/core/refusals`       | server  | `createRefusalError` and `createRefusalResponse`: a refusal's English sentence with the message key a page words it by                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `@pravahaone/core/api`            | either  | `getBrowserZone`, `readStored` and `writeStored` (web storage that never throws), the request wrapper (`getApiRoute`, `postJson`, `fetchJson`, `fetchDocuments`)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@pravahaone/core/captcha`        | server  | `turnstileCaptcha({ origins, secretKey })`: Turnstile as the plugins take it, profile's Better Auth options and the others' `captcha.verify`; `verifyCaptcha`                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `@pravahaone/core/db`             | server  | `lockRow`: a document's row, locked for the request's transaction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `@pravahaone/core/storage`        | server  | `siteStorage`: the site's file storage by `STORAGE_PROVIDER`, from the storage libraries the site passes                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `@pravahaone/core/tokens`         | server  | `createToken`, `getConfirmationExpiry`: bearer tokens for links that act without a session; `isSecretEqual`: a presented secret compared in constant time                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `@pravahaone/core/agents`         | server  | `agents({ tools })`: Payload's MCP endpoint for an agent signed in as its person, by a Better Auth session, within `access.agents`                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

What a plugin calls without the platform lives in `@pravahaone/shared` and
is exported again here: the refusal helpers, the request client,
`getFormErrorMessage`, `getId`, `formatDateTime`, the zone helpers, the server URL,
the options store, `withTransaction` and the link tokens. A plugin meant to
install without the platform imports them from `shared`.

## Limits

- Core has no website. The header, footer, link fields, search and
  redirects name `pages` and `posts`, so they are in
  `@pravahaone/payload-content`. `defaultEditor` takes its link collections
  as an argument for the same reason.
- The account model is `@pravahaone/payload-profile`'s. Without it,
  `pravaha()` makes a minimal `users` collection with Payload's local
  sign-in, so a site with core alone starts.
- Sending email and text messages is `@pravahaone/payload-messaging`'s. The
  Stripe adapter, the payments inbox, the payment methods, `formatAmount`
  and `paymentEntriesField` are `@pravahaone/payload-payment`'s.
- Core's adapters import each module's options, roles and helpers, and
  wire a module only where the site lists its plugin. No module imports
  core.
- The root entry, `./fields` and `./lib` reach client components and import
  nothing server-only. The client-boundary check holds this.
- `process.env` is read only by the readers in `./env`.

## Documentation

The [core module page](https://pravahaone.github.io/pravaha/docs/modules/core/) in
the docs, which `pnpm --filter @pravahaone/docs dev` serves on port 3100.

## Development

The package has no build step: every subpath resolves to `src/`.

- `pnpm check`: types
- `pnpm test:unit`
- `pnpm test:int`: needs Postgres, the `pravaha_core` database or
  `PRAVAHA_CORE_DATABASE_URL`

`dev/payload.config.ts` is core with no module. The integration suite
starts it, `pnpm payload` runs the CLI against it, and
`pnpm generate:types` writes its types to `dev/payload-types.ts`, which is
not committed.

## License

MIT
