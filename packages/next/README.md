# @pravahaone/next

Pravaha's binding to Next.js: the sections the modules draw, gathered in
one package and exported per module, the way `@payloadcms/next` exports
its views and layouts. A module stays
framework-free, its plugin, server tier, admin components, requests
(`./api`) and hooks (`./client/react`), and never imports this package;
this package imports the modules.

## Install

```sh
pnpm add @pravahaone/next
```

`next`, `next-intl`, `react` and `react-dom` are peers, the app's own
copies, and so are Payload's own `@payloadcms/live-preview-react`,
`@payloadcms/plugin-form-builder`, `@payloadcms/richtext-lexical` and
`@payloadcms/ui` (`@payloadcms/plugin-ecommerce` optional, for the store's
sections), at the app's Payload version, and `@pravahaone/core`,
`@pravahaone/ui`, `@pravahaone/theme`, `@pravahaone/payload-content` and
`@pravahaone/payload-profile`, which every view group draws on, and
`better-auth`, whose types the account's sections name, of which the app
holds one each. Every other module is an optional peer: an entry needs its
own module and the modules its sections are built on, and an app that never
imports an entry never installs its module. `@pravahaone/ui` is private to
Pravaha's workspace until published, so outside it the sections cannot be
mounted yet.

## Use

A page or a block registry imports a module's sections from its entry:

```ts
import { LocationDetail } from '@pravahaone/next/location'
```

A site that means to own a section's renderer copies it into its app
with `shadcn add` from the registry instead, and points its route at the
copy (the docs site's Sections page lists every item).

## Entries

| Import                          | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/next/content`      | The section tier: the header and footer, the error boundary under `[locale]` (`ErrorPage`), rich text, blocks, heros, listing views, the search UI, the staff bar, the album card and gallery, and `defineRenderers`; for a site's own renderer, the hero's background and scrim (`HeroBackground`, `heroTextTreatment`, `headerOverlayAttrs`) the listing's dates (`formatListingDate`, `ListingDate`, `byDay`, `formatDay`, `formatTime`), a person's facts and a quote as a renderer is handed them (`PersonFactsView`, `PersonFacts`, `QuoteView`, `Saying`); `RichText`'s `reading` (Payload and the locale) lets a quote in a post read its record |
| `@pravahaone/next/reservation`  | `ReservationsSection`, `RegistrationsSection`, `PriceChooser`, `PayNowButton`, `EventList`, `EventDetail`, `Ticket`, the desk's screens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@pravahaone/next/subscription` | `NewsletterSignup` and its form, `ConfirmClient`, `UnsubscribeClient`, `NotificationsClient`, `NewsletterPreferencesSection`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `@pravahaone/next/location`     | `LocationDetail`, the location's page; `LocationHeader` and its block, `LocationHeaderBlock`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `@pravahaone/next/payment`      | `ReportPayment`, the "Paid by Zelle or check?" form; `ReportedPayment` and `ReportedGifts`, what a record shows while its report is open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `@pravahaone/next/publication`  | The reader's components: `Contents`, `Breadcrumb`, `EntryNavigation`, `InPageToc`, `SeriesParts`, `PublicationCard`, `DownloadLink`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@pravahaone/next/donation`     | `DonateClient`, `DonationsSection`, `RecurringDonationSection`, `RecurringDonationHold`, `VerifyClient`, the enrichment items, the donor badge, the letter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `@pravahaone/next/store`        | `StoreProvider`, `StoreLink`, `StoreCatalog`, `ProductCard`, `ProductDetail`, `ProductGallery`, `AddToCartSection`, `Checkout`, `OrdersSection`, `GuestOrderSection`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `@pravahaone/next/publication`  | The reader's components: `Contents`, `Breadcrumb`, `EntryNavigation`, `InPageToc`, `SeriesParts`, `PublicationCard`, `DownloadLink`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Views

The pages and layouts the reference app mounts are views: each takes the
site's Payload config with the arguments Next gives the route, as
`@payloadcms/next/views` takes it, and reads Payload, the site and every
module's options through it. A route file keeps what Next reads from the
file itself (`dynamic`, `generateStaticParams`) and passes the config:

```tsx
import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountDonationsPage } from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) => AccountDonationsPage({ config, params })

export default Page
```

Each group needs only its module, the modules that module needs, and
content and profile, which every Pravaha site has: an app that imports
`@pravahaone/next/views/account` installs no store, and the store's tab of
orders is `@pravahaone/next/views/store`'s.

A view that draws the site's content (a page's blocks, a post's rich
text) also takes the site's `sections`, the registry its
`renderers.ts` defines with `defineRenderers`, as Payload's root page takes
the app's `importMap`; a section of posts takes the `kind` its route names.

| Import                               | Holds                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/next/views`             | `RouteArgs`, what Next gives a route file; `localeParams(config)`, a `[locale]` segment's static params                                                                                                                                                                                                                                                                     |
| `@pravahaone/next/views/account`     | Profile's account: its shell (`AccountLayout`, `generateAccountMetadata`), its own tabs and the pages its mailed links open; a tab another module adds is in that module's group                                                                                                                                                                                            |
| `@pravahaone/next/views/auth`        | The sign-in screens (`LoginViewPage`, `loginViewParams`), the bare `/login` and the failed sign-in's page                                                                                                                                                                                                                                                                   |
| `@pravahaone/next/views/content`     | The site's pages at their stored paths (`SitePage`, the home page with no path), a kind's posts and their index (`PostIndexPage`, `PostPage`), the albums, the legal documents and the search; the handlers a route file is given as its `GET` or default export: the feeds (`contentFeed`), the preview (`previewEnter`, `previewExit`) and the sitemap (`contentSitemap`) |
| `@pravahaone/next/views/donation`    | The give page with its chrome and thanks, the page a letter's QR code opens, the account's tab of gifts (`AccountDonationsPage`), and profile's page that closes the account as a site that takes donations mounts it (`AccountDeleteAccountPage`)                                                                                                                          |
| `@pravahaone/next/views/location`    | A location's page and its static params, and its contact card, `locationVCard(config)`, a route's `GET`                                                                                                                                                                                                                                                                     |
| `@pravahaone/next/views/newsletter`  | The pages a subscriber's confirmation and unsubscribe links open, and the account's tab of what the member is sent (`AccountNotificationsPage`)                                                                                                                                                                                                                             |
| `@pravahaone/next/views/publication` | The publications, a publication's front page and its entries, read as the reader may see them                                                                                                                                                                                                                                                                               |
| `@pravahaone/next/views/reservation` | An event's page, the event desk with the ticket a registration opens, the house desk, and the account's tabs of reservations and registrations                                                                                                                                                                                                                              |
| `@pravahaone/next/views/site`        | The root layout under `[locale]` (`SiteLayout`, `generateSiteMetadata`), its 404 (`NotFoundPage`), and the site's `robots.ts` and `manifest.ts`, `siteRobots(config)` and `siteManifest(config)`                                                                                                                                                                            |
| `@pravahaone/next/views/store`       | The catalog, a product's page and its static params, the checkout and its layout, and the account's tab of orders (`AccountOrdersPage`)                                                                                                                                                                                                                                     |

Every page, layout and handler of the reference app is a view. The root
layout under `[locale]`, `SiteLayout`, is the frame, content's and
profile's; the route file gives it the site's chrome, which its
modules decide: its fonts, header and footer, the providers its modules
want around every page, its part of the account's reminders and the
paths where a person pays:

```tsx
const Layout = ({ children, params }: Args) =>
  SiteLayout({
    account: AccountEnrichment,
    children,
    className: fontVariables,
    config,
    footer: (locale) => <Footer locale={locale} />,
    header: (locale) => <Header locale={locale} />,
    params,
    providers: Providers,
    quiet: (locale) => [donationPath(locale, 'give'), checkoutPath(locale)],
  })
```

better-auth-ui's screens are its shadcn registry items, copied into
`src/profile/better-auth-ui/` by the CLI with this package's
`components.json` and locked by hash (`tools/scripts/better-auth-ui.mjs`);
they are regenerated, never edited.

## Boundary

Each folder under `src/` is one module's sections, a section tier: it
reaches its module through the module's published entries and another module's sections through `@pravahaone/next/<module>`,
never by a relative path out of its folder. Lint refuses the relative
path and so does the registry's check, which is what lets the registry
carry a section to a site as a file. A module that imports this
package is refused by lint and by `check-client-boundaries`.

## Development

The workspace reads `src/` through the `exports`; `pnpm build` writes
`dist/` with `swc` for JavaScript and `tsc` for declarations, which
`publishConfig` points the published entries at. `pnpm check` (types) and
`pnpm lint`.
