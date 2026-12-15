import path from 'path'
import { fileURLToPath } from 'url'
import { after } from 'next/server'
import { smsPlugin } from '@elghaied/payload-plugin-sms'

import { en } from '@payloadcms/translations/languages/en'
import { es } from '@payloadcms/translations/languages/es'
import { buildConfig } from 'payload'

import { audiencesByRoles, fromRoles } from '@pravahaone/core/access'
import { agents } from '@pravahaone/core/agents'
import { turnstileCaptcha } from '@pravahaone/core/captcha'
import { defaultEditor } from '@pravahaone/core/editor'
import {
  envBoolean,
  envCount,
  envList,
  envNumber,
  envRedirectPath,
  envZone,
  googleAddressUspsCass,
  googleMapsApiKey,
  payloadServerUrlFrom,
  siteOriginsFrom,
} from '@pravahaone/core/env'
import { defaultCountry } from '@pravahaone/core/lib'
import {
  holdersOf,
  mailSite,
  policyOf,
  pravaha,
  PRAVAHA_INCIDENTAL_RECORDS,
  PRAVAHA_RECORD_LABELS,
  PRAVAHA_RECORDS,
  PRAVAHA_TRANSLATABLE,
  reservedPathOwner,
  siteIdentityOf,
} from '@pravahaone/core/plugin'
import { nextRevalidate } from '@pravahaone/next/revalidate'
import {
  content,
  CONTENT_PERMISSIONS,
  publishedPrivacyVersion,
  publishedTermsVersion,
  searchIndex,
} from '@pravahaone/payload-content'
import { contentEmailBlocks } from '@pravahaone/payload-content/email'
import { registerBlocks } from '@pravahaone/payload-content/registries'
import {
  DONATION_PERMISSIONS,
  DONATION_SEGMENT,
  donationPlugin,
} from '@pravahaone/payload-donation'
import {
  LOCATION_PERMISSIONS,
  locationPlugin,
  organizationIdentity,
} from '@pravahaone/payload-location'
import { messagingPlugin } from '@pravahaone/payload-messaging'
import {
  PAYMENT_PERMISSIONS,
  paymentPlugin,
  type BankProfile,
} from '@pravahaone/payload-payment'
import { stripeAdapter } from '@pravahaone/payload-payment/stripe'
import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'
import {
  PUBLICATION_PERMISSIONS,
  publicationPlugin,
} from '@pravahaone/payload-publication'
import {
  RESERVATION_PERMISSIONS,
  RESERVATION_LOCATION_PERMISSIONS,
  reservationPlugin,
} from '@pravahaone/payload-reservation'
import { STORE_PERMISSIONS, storePlugin } from '@pravahaone/payload-store'
import {
  SUBSCRIPTION_PERMISSIONS,
  subscriptionPlugin,
} from '@pravahaone/payload-subscription'
import { translatePlugin } from '@pravahaone/payload-translate'
import { googleCloudTranslate } from '@pravahaone/payload-translate/google-cloud'

import {
  bulkMailer,
  databaseAdapter,
  emailAdapter,
  smsAdapter,
  storage,
} from '@/adapters/adapters'
import { appleWallet, googleWallet } from '@/adapters/wallets'
import { AddressBlock } from '@/blocks/address-block/config'
import config from '@/pravaha.config'
import { ADMIN_ROUTE } from '@/routes'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Turnstile on `TURNSTILE_SECRET_KEY`, the captcha the plugins take as the
// site's: Better Auth's options for sign-up, and the
// check a visitor's form, registration, payment, gift and subscription answer.
const { auth: signUpCaptcha, verify } = turnstileCaptcha({
  origins: siteOriginsFrom(process.env),
  secretKey: process.env.TURNSTILE_SECRET_KEY,
})

// The site's address, and a preview's second one, which accounts are served
// at too.
const [siteUrl, ...previewOrigins] = siteOriginsFrom(process.env)

// The languages a run of rich text, a name in its own script and a
// quote's original may be marked in, each labeled in its own language:
// one written left to right in Latin letters, one in another script and
// one written right to left. A site lists its own.
const markedLanguages = [
  { label: 'Français', value: 'fr' },
  { label: 'Ελληνικά', value: 'el' },
  { label: 'العربية', value: 'ar' },
]

// Legal thresholds, kept in source with the rest of the config: the account
// plugin's, and the age reservation counts a guest a minor below. A site
// that serves only the United States may set `minimumAge` to 13.
const memberPolicy = {
  ageOfMajority: 18,
  collectBirthdate: false,
  minimumAge: 16,
  restrictMinorAccounts: true,
}

// The bank this site banks with, an invented one: how the payments
// inbox reads its checking account's activity export. The columns are read
// by position after one header row, a row of money coming in says `CREDIT`,
// and a Zelle credit is one of the bank's two types, described as "Zelle
// payment from", the name, the reference. A site writes its own bank's here.
const bank: BankProfile = {
  columns: {
    amount: 3,
    description: 2,
    direction: 0,
    postingDate: 1,
    type: 4,
  },
  creditValue: 'CREDIT',
  currency: 'usd',
  dateFormat: 'MM/DD/YYYY',
  headerRows: 1,
  key: 'example-bank',
  label: 'Example Bank checking',
  methods: [
    {
      method: 'zelle',
      pattern: /^zelle payment from\s+(.+?)\s+([A-Za-z0-9]{10,14})$/i,
      types: ['P2P_CREDIT', 'P2P_FROM_OTHER_BANK'],
    },
    // A row with no reference is still a payment: the name alone.
    {
      method: 'zelle',
      pattern: /^zelle payment from\s+(.+)$/i,
      types: ['P2P_CREDIT', 'P2P_FROM_OTHER_BANK'],
    },
  ],
}

/** A sign-in provider, on only with both of its values. */
const oauth = (clientId?: string, clientSecret?: string) =>
  clientId && clientSecret ? { clientId, clientSecret } : undefined

export default buildConfig({
  admin: {
    importMap: {
      baseDir: path.resolve(dirname),
    },
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // The staff panel is at Payload's default; the setting is
  // written so the config and the pieces that run without it (the proxy,
  // the seed, the end-to-end suite) read the same `ADMIN_ROUTE`. It is a
  // route directory too (`app/(payload)/admin`), so the two move together;
  // links read `config.routes.admin`.
  routes: { admin: ADMIN_ROUTE },
  // The panel's languages: English, the fallback, and Spanish, which
  // Payload and the plugins both word the panel in.
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en, es },
  },
  editor: defaultEditor({
    languages: markedLanguages.map(({ label, value }) => ({
      name: label,
      value,
    })),
    linkCollections: ['pages', 'posts'],
  }),
  db: databaseAdapter,
  cli: {
    commands: {
      seed: './cli/seed.ts#seedCommand',
    },
  },
  // The site's origin, once: Payload builds the panel's API calls and an
  // upload's URL on it, and every module's absolute link reads it back. A
  // preview answers at two addresses and is given none, so its panel calls
  // whichever it was opened at.
  serverURL: payloadServerUrlFrom(process.env),
  cors: siteOriginsFrom(process.env),
  // The origins a signed-in request may come from; the session cookie from
  // any other reads as signed out.
  csrf: siteOriginsFrom(process.env),
  email: emailAdapter,
  // Each plugin declares where it runs (`PLUGIN_ORDER`), so the list is in
  // no load-bearing order: `pravaha()` first and its closing plugin last,
  // delivery, payments and accounts before content, and what extends
  // content, places and every module's registrations after it.
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, '../public/media') },
      // The site's storage adapters (`adapters/storage.ts`).
      storage,
    }),
    // Mail written inside a write is sent by Next's `after` once the
    // response is out; the scheduled job run (`vercel.json`) sends what a
    // request did not.
    // The adapters are this site's (`adapters/delivery.ts`).
    messagingPlugin({
      mail: {
        afterResponse: after,
        bulk: bulkMailer,
        sender: {
          address: process.env.EMAIL_FROM_ADDRESS,
          name: process.env.EMAIL_FROM_NAME,
        },
        sink: process.env.MAIL_SINK_DIR,
      },
      site: mailSite(config),
    }),
    // Text messages through this site's gateway, or no plugin at all,
    // so the account page says the channel is off. No log collection: it
    // would hold every one-time code sent.
    ...(smsAdapter
      ? [
          smsPlugin({
            adapter: smsAdapter,
            collections: { logs: false },
            widgets: false,
          }),
        ]
      : []),
    // The card processor as an adapter: this
    // site keeps its Stripe keys in `.env`, read here and nowhere
    // else. The payments inbox reads the export of the bank this site
    // banks with (`bank`, above).
    paymentPlugin({
      access: fromRoles(PAYMENT_PERMISSIONS),
      // Who the organization is on a check, as the locations say.
      payee: organizationIdentity,
      processors: process.env.STRIPE_SECRET_KEY
        ? [
            stripeAdapter({
              publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
              secretKey: process.env.STRIPE_SECRET_KEY,
              webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
            }),
          ]
        : [],
      bank: { profiles: [bank] },
      currency: config.currency,
      // Where people send money outside Stripe: an example for the invented
      // organization. Replace each row with the site's own, or remove it;
      // a change is a deploy.
      waysToPay: [
        { handle: 'giving@example.org', method: 'zelle' },
        { method: 'check', payee: 'Example Organization' },
      ],
    }),
    // The account plugin reads no environment variable itself: its options are read from `.env` here, each as the boot
    // report reads it.
    // An address a member verifies claims the records the modules keep at
    // it: gifts, registrations, orders, a subscription. The labels word what
    // a member holds; the incidental rows are not theirs to lose.
    profilePlugin({
      access: fromRoles(PROFILE_PERMISSIONS),
      address: {
        google: {
          apiKey: googleMapsApiKey(),
          uspsCass: googleAddressUspsCass(),
        },
      },
      auth: {
        baseUrl: siteUrl,
        secret: process.env.BETTER_AUTH_SECRET,
        trustedOrigins: previewOrigins,
        ipAddress: {
          ipAddressHeaders: envList(process.env.AUTH_IP_ADDRESS_HEADERS),
          trustedProxies: envList(process.env.AUTH_TRUSTED_PROXIES),
        },
      },
      crypto: { encryptionKeys: envList(process.env.FIELD_ENCRYPTION_KEYS) },
      documents: {
        staticDir: path.resolve(dirname, '../private-uploads/documents'),
      },
      recovery: {
        windowDays: envNumber(process.env.ACCOUNT_RECOVERY_WINDOW_DAYS),
      },
      signup: {
        defaultPostLoginPath: envRedirectPath(
          process.env.AUTH_DEFAULT_POST_LOGIN_PATH,
        ),
        defaultTimezone: envZone(process.env.AUTH_DEFAULT_TIMEZONE),
        requireFirstName: envBoolean(process.env.AUTH_REQUIRE_FIRST_NAME),
      },
      site: { defaultCountry: defaultCountry(config.site.country) },
      social: {
        apple: oauth(
          process.env.APPLE_CLIENT_ID,
          process.env.APPLE_CLIENT_SECRET,
        ),
        google: oauth(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET,
        ),
      },
      captcha: signUpCaptcha,
      currentTermsVersion: publishedTermsVersion,
      memberPolicy,
      records: PRAVAHA_RECORDS,
      recordLabels: PRAVAHA_RECORD_LABELS,
      incidentalRecords: PRAVAHA_INCIDENTAL_RECORDS,
    }),
    // The album photos live outside `public/`, as the publication files do:
    // they are served through Payload's file route, which checks read access.
    ...content({
      access: { ...fromRoles(CONTENT_PERMISSIONS), ...audiencesByRoles },
      revalidate: nextRevalidate,
      captcha: { verify },
      notify: { legal: holdersOf(CONTENT_PERMISSIONS.updateLegalDocuments) },
      // The platform's policy, reserved paths and site identity, which the
      // legal documents, pages, redirects and page metadata read.
      legal: { policy: policyOf },
      reservedPathOwner,
      site: { identity: siteIdentityOf },
      preview: { secret: process.env.PREVIEW_SECRET },
      albums: { staticDir: path.resolve(dirname, '../album-photos') },
      // A post names its authors by their biographies, by a printed name
      // for a contributor who has none, or both.
      byline: { posts: 'mixed' },
      records: { languages: markedLanguages },
    }),
    // This site's own block, offered in the footer's rich text; its
    // renderer is named in `renderers.ts`.
    (payloadConfig) =>
      registerBlocks(payloadConfig, 'web', [
        { block: AddressBlock, sets: ['footer'] },
      ]),
    // The files live outside `public/`: they are served through Payload's
    // file route, which checks read access, never as static assets.
    publicationPlugin({
      access: fromRoles(PUBLICATION_PERMISSIONS),
      files: { staticDir: path.resolve(dirname, '../publication-files') },
    }),
    subscriptionPlugin({
      access: fromRoles(SUBSCRIPTION_PERMISSIONS),
      replyTo: process.env.EMAIL_REPLY_TO,
      webhook: { secret: process.env.RESEND_WEBHOOK_SECRET },
      blocks: contentEmailBlocks,
      captcha: { verify },
      // Events mail as posts do, with a reminder to whoever has not
      // registered.
      collections: ['posts', 'events'],
      // A subscription records the privacy policy it was asked under, and
      // every issue prints the organization's postal address.
      currentNoticeVersion: publishedPrivacyVersion,
      postalAddress: organizationIdentity,
    }),
    // Pages, posts and albums may name the place they are about, a facility
    // stands in one, and a timeline entry belongs to
    // one's history.
    // A location's address starts in the site's country, with Google's
    // lookup on the browser key this site's `.env` names.
    locationPlugin({
      access: fromRoles(LOCATION_PERMISSIONS),
      revalidate: nextRevalidate,
      address: {
        defaultCountry: defaultCountry(config.site.country),
        google: {
          apiKey: googleMapsApiKey(),
          uspsCass: googleAddressUspsCass(),
        },
      },
      collections: [
        'pages',
        'posts',
        'facilities',
        'albums',
        'timeline-entries',
      ],
      // The legal entities' signatures, under the birthdate's keys.
      crypto: { encryptionKeys: envList(process.env.FIELD_ENCRYPTION_KEYS) },
    }),
    donationPlugin({
      access: fromRoles(DONATION_PERMISSIONS),
      captcha: { verify },
      currency: config.currency,
      letter: { logo: path.resolve(dirname, '../public/logo-light.svg') },
      notify: {
        failedPayments: holdersOf(PAYMENT_PERMISSIONS.reconcilePayments),
      },
      // The other ways to donate, after the ways to pay: an example for the
      // invented organization.
      waysToDonate: [
        { kind: 'employer-matching', name: 'Benevity' },
        { kind: 'donor-advised-fund' },
      ],
      waysToDonateIntroduction: {
        en: 'Thank you for keeping the lamp lit.',
        es: 'Gracias por mantener la lámpara encendida.',
      },
    }),
    // The donate link on every ticket is this site's, since it runs
    // the donation module.
    reservationPlugin({
      access: fromRoles(RESERVATION_PERMISSIONS, {
        byLocation: RESERVATION_LOCATION_PERMISSIONS,
      }),
      notify: {
        bookings: holdersOf(
          RESERVATION_PERMISSIONS.manageBookings,
          RESERVATION_PERMISSIONS.coordinateEventsAt,
        ),
        stays: holdersOf(
          RESERVATION_PERMISSIONS.confirmStays,
          RESERVATION_PERMISSIONS.coordinateStaysAt,
        ),
      },
      stays: true,
      captcha: { verify },
      checkInOpensMinutesBefore: envCount(
        process.env.RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE,
      ),
      currency: config.currency,
      deadlines: {
        reminderHoursBefore: envCount(
          process.env.RESERVATION_REMINDER_HOURS_BEFORE,
        ),
        selfServiceHours: envCount(
          process.env.RESERVATION_SELF_SERVICE_DEADLINE_HOURS,
        ),
      },
      largestParty: envCount(process.env.RESERVATION_LARGEST_PARTY),
      links: { donate: `/${DONATION_SEGMENT}` },
      ageOfMajority: memberPolicy.ageOfMajority,
      // The wallets this site set (`adapters/wallets.ts`), and the
      // logo a pass wears, which is its icon too.
      wallet: {
        apple: appleWallet,
        google: googleWallet,
        logo: path.resolve(dirname, '../public/logo-light.svg'),
      },
    }),
    // Orders collected in person may be paid when they are collected.
    storePlugin({
      access: fromRoles(STORE_PERMISSIONS),
      revalidate: nextRevalidate,
      captcha: { verify },
      notify: { orders: holdersOf(STORE_PERMISSIONS.manageOrders) },
      currency: config.currency,
      // Every order asks for the tick on the published terms of use.
      currentTermsVersion: publishedTermsVersion,
      payAtPickup: true,
      // One flat rate for every country, its label in each of the site's
      // languages; a site sets its own. Tax rates and a volume discount
      // are options too (`taxRates`, `volumeTiers`), none here. A change
      // to any of them is a deploy.
      shippingRates: [
        {
          label: { en: 'Standard post', es: 'Correo ordinario' },
          bands: [{ upTo: 50_000, amount: 400 }],
        },
      ],
    }),
    searchIndex,
    // What each module keeps in sync. Without a Google project nothing is
    // translated, and the locales are still kept in sync.
    translatePlugin({
      collections: {
        ...PRAVAHA_TRANSLATABLE.content.collections,
        ...PRAVAHA_TRANSLATABLE.location.collections,
        ...PRAVAHA_TRANSLATABLE.publication.collections,
        ...PRAVAHA_TRANSLATABLE.reservation.collections,
        ...PRAVAHA_TRANSLATABLE.store.collections,
      },
      globals: {
        ...PRAVAHA_TRANSLATABLE.core.globals,
        ...PRAVAHA_TRANSLATABLE.content.globals,
      },
      provider: process.env.GOOGLE_TRANSLATE_PROJECT_ID?.trim()
        ? googleCloudTranslate({
            credentials: process.env.GOOGLE_TRANSLATE_CREDENTIALS_JSON,
            projectId: process.env.GOOGLE_TRANSLATE_PROJECT_ID.trim(),
          })
        : undefined,
    }),
    // The agent endpoint (`/api/mcp`), reaching what `access.agents` in
    // pravaha.config.ts lists; a site's own tools go in `tools`.
    agents(),
  ],
  secret: process.env.PAYLOAD_SECRET,
  // Payload sends its makers no usage data; remove the line to send it.
  telemetry: false,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
