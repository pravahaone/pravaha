# @pravahaone/next

The Next.js side of a Pravaha site: the pages, layouts and sections the
modules draw, exported per module, as `@payloadcms/next` exports its views.

- Sections for each module, such as `LocationDetail` or `Checkout`, under
  `@pravahaone/next/<module>`
- Views, the pages and layouts a route file mounts, under
  `@pravahaone/next/views/<group>`
- The sign-in and account screens, on better-auth-ui
- Route handlers for feeds, the sitemap and preview

A module never imports this package. This package imports the modules.

## Install

```sh
pnpm add @pravahaone/next
```

Peers, the app's own copies:

- `next`, `next-intl`, `react` and `react-dom`
- Payload's `@payloadcms/live-preview-react`,
  `@payloadcms/plugin-form-builder`, `@payloadcms/richtext-lexical` and
  `@payloadcms/ui`, at the app's Payload version, and
  `@payloadcms/plugin-ecommerce` (optional, for the store's sections)
- `@pravahaone/core`, `@pravahaone/ui`, `@pravahaone/theme`,
  `@pravahaone/payload-content` and `@pravahaone/payload-profile`, which
  every view group uses
- `better-auth`, whose types the account's sections name

Every other module is an optional peer. An entry needs its own module and
the modules its sections are built on, so an app that never imports an
entry never installs its module.

## Use

A page or a block registry imports a module's sections from its entry:

```ts
import { LocationDetail } from '@pravahaone/next/location'
```

To own a section's renderer, copy it into your app with `shadcn add` from
the registry, and point the route at the copy. The docs' Sections page
lists every item. A site made by `@pravahaone/create` has no
`components.json` for `shadcn add` to read. When you make the site,
`--own` copies a content renderer (a `content-renderer-*` item); it takes
no other item.

## Entries

| Import                          | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/next/content`      | The section tier: the header and footer, the error boundary under `[locale]` (`ErrorPage`), rich text, blocks, heroes, listing views, the search UI, the staff bar, the album card and gallery, and `defineRenderers`; for a site's own renderer, the hero's background and scrim (`HeroBackground`, `getHeroTextTreatment`, `getHeaderOverlayAttrs`), the listing's dates (`formatListingDate`, `ListingDate`, `groupByDay`, `formatDay`, `formatTime`), a person's facts and a quote as a renderer is handed them (`PersonFactsView`, `PersonFacts`, `QuoteView`, `Saying`); `RichText`'s `reading` (Payload and the locale) lets a quote in a post read its record |
| `@pravahaone/next/donation`     | `DonateClient`, `DonationsSection`, `RecurringDonationSection`, `RecurringDonationGate`, `VerifyClient`, the enrichment items, the donor badge, the letter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `@pravahaone/next/location`     | `LocationDetail`, the location's page; `LocationHeader` and its block, `LocationHeaderBlock`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `@pravahaone/next/payment`      | `PaymentReportForm`, the "Paid by Zelle or check?" form; `ReportedPayment` and `ReportedDonations`, what a record shows while its report is open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@pravahaone/next/profile`      | The account and sign-in screens: `AuthUIView` and `AuthUIProvider`, `AccountShell` and its navigation, the profile, security, email and phone sections, `LanguageMenu` and `SchemeMenu`; better-auth-ui's copies under `./profile/better-auth-ui/*`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `@pravahaone/next/publication`  | The reader's components: `Contents`, `Breadcrumb`, `EntryNavigation`, `InPageToc`, `SeriesParts`, `PublicationCard`, `DownloadLink`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `@pravahaone/next/reservation`  | `ReservationsSection`, `RegistrationsSection`, `PriceChooser`, `PayNowButton`, `EventList`, `EventDetail`, `Ticket`, the check-in screens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `@pravahaone/next/store`        | `StoreProvider`, `StoreLink`, `StoreCatalog`, `ProductCard`, `ProductDetail`, `ProductGallery`, `AddToCartSection`, `Checkout`, `OrdersSection`, `GuestOrderSection`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@pravahaone/next/subscription` | `NewsletterSignup` and its form, `ConfirmClient`, `UnsubscribeClient`, `NotificationsClient`, `NewsletterPreferencesSection`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `@pravahaone/next/proxy`        | `createSiteProxy`: the site's proxy, which prefixes every page with a locale and sends a visitor without a session from a signed-in-only area to sign-in; the site's `src/proxy.ts` calls it                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Views

A view is a page, layout or route handler. It takes the site's Payload
config with the arguments Next gives the route, as `@payloadcms/next/views`
does, and reads Payload, the site and every module's options through it. A
route file keeps what Next reads from the file (`dynamic`,
`generateStaticParams`) and passes the config:

```tsx
import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountDonationsPage } from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) => AccountDonationsPage({ config, params })

export default Page
```

Each group needs only its module, the modules that module needs, and
content and profile. An app that imports `@pravahaone/next/views/account`
installs no store: the store's tab of orders is in
`@pravahaone/next/views/store`.

A view that draws the site's content, such as a page's blocks or a post's
rich text, also takes the site's `sections`: the registry its
`renderers.ts` defines with `defineRenderers`, as Payload's root page takes
the app's `importMap`. A section of posts takes the `kind` its route names.

| Import                               | Holds                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pravahaone/next/views`             | `RouteArgs`, what Next gives a route file; `generateLocaleParams(config)`, a `[locale]` segment's static params                                                                                                                                                                                                                                                                                      |
| `@pravahaone/next/views/account`     | Profile's account: its shell (`AccountLayout`, `generateAccountMetadata`), its own tabs and the pages its mailed links open; a tab another module adds is in that module's group                                                                                                                                                                                                                     |
| `@pravahaone/next/views/auth`        | The sign-in screens (`LoginViewPage`, `generateLoginViewParams`), the bare `/login` and the failed sign-in's page                                                                                                                                                                                                                                                                                    |
| `@pravahaone/next/views/content`     | The site's pages at their stored paths (`SitePage`, the home page with no path), a kind's posts and their index (`PostIndexPage`, `PostPage`), the albums, the legal documents and the search; the handlers a route file is given as its `GET` or default export: the feeds (`createFeedRoute`), the preview (`createPreviewEnterRoute`, `handlePreviewExit`) and the sitemap (`createSitemapRoute`) |
| `@pravahaone/next/views/donation`    | The donate page with its chrome and thanks, the page a letter's QR code opens, the account's tab of donations (`AccountDonationsPage`), and profile's page that closes the account as a site that takes donations mounts it (`AccountDeleteAccountWithDonationsPage`)                                                                                                                                |
| `@pravahaone/next/views/location`    | A location's page and its static params, and its contact card, `createLocationVCardRoute(config)`, a route's `GET`                                                                                                                                                                                                                                                                                   |
| `@pravahaone/next/views/newsletter`  | The pages a subscriber's confirmation and unsubscribe links open, and the account's tab of what the member is sent (`AccountNotificationsPage`)                                                                                                                                                                                                                                                      |
| `@pravahaone/next/views/publication` | The publications, a publication's front page and its entries, read as the reader may see them                                                                                                                                                                                                                                                                                                        |
| `@pravahaone/next/views/reservation` | An event's page, the event check-in with the ticket a registration opens, the stay check-in, and the account's tabs of reservations and registrations                                                                                                                                                                                                                                                |
| `@pravahaone/next/views/site`        | The root layout under `[locale]` (`SiteLayout`, `generateSiteMetadata`), its 404 (`NotFoundPage`), and the site's `robots.ts` and `manifest.ts`, `createRobotsRoute(config)` and `createManifestRoute(config)`                                                                                                                                                                                       |
| `@pravahaone/next/views/store`       | The catalog, a product's page and its static params, the checkout and its layout, and the account's tab of orders (`AccountOrdersPage`)                                                                                                                                                                                                                                                              |

The root layout under `[locale]`, `SiteLayout`, is content's and
profile's. The route file gives it what the site's modules decide: its
fonts, header and footer, the providers every page needs, its part of the
account's reminders, and the paths where a person pays:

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
    quiet: (locale) => [
      buildDonationPath(locale, 'donate'),
      buildCheckoutPath(locale),
    ],
  })
```

The sign-in pages and the pages under `/auth/` have a second root layout,
`src/app/(auth)/[locale]/layout.tsx`. It calls `SiteLayout` with no header
or footer and draws each page in `AuthFrame` from
`@pravahaone/next/profile`, with `reminders: false`: these pages show no
account reminder and do not offer the device's time zone.

Its `NextIntlClientProvider` sends the browser every message but the
modules' namespaces that only server components read, which
`SERVER_ONLY` in `src/views/site/omit-server-only-messages.ts` lists. A client
component, the site's own included, cannot read those; a site's own
namespaces are sent whole.

## Limits

- better-auth-ui's screens are its shadcn registry items, copied into
  `src/profile/better-auth-ui/` by `tools/scripts/better-auth-ui.mjs` and
  locked by hash. Sync them again; never edit them.
- Each folder under `src/` is one module's sections. It reaches its module
  through the module's published entries, and another module's sections
  through `@pravahaone/next/<module>`, never by a relative path out of its
  folder. Lint and the registry check refuse such a path, which is what
  lets the registry copy a section into a site as a file.
- A module that imports this package is refused by lint and by
  `check-client-boundaries`.

## Documentation

The [UI module page](https://pravahaone.github.io/pravaha/docs/modules/ui/) and each
module's page in `apps/docs/content/docs/modules/`.

## Development

The workspace reads `src/` through `exports`. `pnpm build` writes `dist/`
with `swc` for JavaScript and `tsc` for declarations, which
`publishConfig` points the published entries at.

- `pnpm check`: types
- `pnpm lint`

## License

MIT
