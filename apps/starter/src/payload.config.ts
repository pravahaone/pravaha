import path from 'path'
import { fileURLToPath } from 'url'
import { after } from 'next/server'
import { smsPlugin } from '@elghaied/payload-plugin-sms'

import { en } from '@payloadcms/translations/languages/en'
import { es } from '@payloadcms/translations/languages/es'
import { buildConfig } from 'payload'

import {
  audiencesByRoles,
  createRolePermissions,
} from '@pravahaone/core/access'
import { agents } from '@pravahaone/core/agents'
import { turnstileCaptcha } from '@pravahaone/core/captcha'
import { defaultEditor } from '@pravahaone/core/editor'
import {
  parseEnvBoolean,
  parseEnvCount,
  parseEnvList,
  parseEnvNumber,
  parseEnvRedirectPath,
  parseEnvTimezone,
  isUspsCassEnabled,
  getGoogleMapsApiKey,
  getPayloadServerUrl,
  getSiteOrigins,
} from '@pravahaone/core/env'
import { getDefaultCountry } from '@pravahaone/core/lib'
import {
  createHolderRecipients,
  mailSite,
  getPolicy,
  pravaha,
  PRAVAHA_INCIDENTAL_RECORDS,
  PRAVAHA_RECORD_LABELS,
  PRAVAHA_RECORDS,
  PRAVAHA_TRANSLATABLE,
  findReservedPathOwner,
  getSiteIdentity,
} from '@pravahaone/core/plugin'
import { nextRevalidate } from '@pravahaone/next/revalidate'
import {
  content,
  CONTENT_PERMISSIONS,
  getPrivacyVersion,
  getTermsVersion,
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
  getOrganizationIdentity,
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
import { AddressBlock } from '@/blocks/address-block/address-block'
import config from '@/pravaha.config'
import { ADMIN_ROUTE } from '@/routes'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Turnstile on `TURNSTILE_SECRET_KEY`: `auth` for Better Auth's sign-up, and
// `verify` for the modules' public forms, from contact forms to checkout.
const { auth: signUpCaptcha, verify } = turnstileCaptcha({
  origins: getSiteOrigins(process.env),
  secretKey: process.env.TURNSTILE_SECRET_KEY,
})

// The site's origin, then a preview's branch address, where sign-in works too
// (`trustedOrigins`).
const [siteUrl, ...previewOrigins] = getSiteOrigins(process.env)

// The languages a run of rich text, a name or a quote may be marked in, each
// labeled in its own: one left to right, one in another script, one right to
// left. A site lists its own.
const markedLanguages = [
  { label: 'Français', value: 'fr' },
  { label: 'Ελληνικά', value: 'el' },
  { label: 'العربية', value: 'ar' },
]

// Legal thresholds for the profile and reservation modules. A site that
// serves only the United States may set `minimumAge` to 13.
const memberPolicy = {
  ageOfMajority: 18,
  collectBirthdate: false,
  minimumAge: 16,
  restrictMinorAccounts: true,
}

// How the payments inbox reads an invented bank's checking-account export;
// a site writes its own bank's here.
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

/**
 * Returns a sign-in provider's options, with what else the provider takes,
 * or undefined unless both are set.
 */
const oauth = <More extends object>(
  clientId?: string,
  clientSecret?: string,
  more?: More,
) =>
  clientId && clientSecret ? { clientId, clientSecret, ...more } : undefined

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
  // Written out so the config and the code that runs without it read the
  // same `ADMIN_ROUTE`; links read `config.routes.admin`.
  routes: { admin: ADMIN_ROUTE },
  // The panel's languages: English, the fallback, and Spanish, which
  // Payload and the modules both translate the panel into.
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en, es },
  },
  editor: defaultEditor({
    languages: markedLanguages.map(({ label, value }) => ({
      name: label,
      value,
    })),
    linkCollections: ['pages', 'posts', 'glossary'],
  }),
  db: databaseAdapter,
  cli: {
    commands: {
      seed: './cli/seed.ts#seedCommand',
    },
  },
  // Payload builds the panel's API calls and upload URLs on it, and every
  // module's absolute link reads it; a preview gets none.
  serverURL: getPayloadServerUrl(process.env),
  cors: getSiteOrigins(process.env),
  // The origins a signed-in request may come from; the session cookie from
  // any other reads as signed out.
  csrf: getSiteOrigins(process.env),
  email: emailAdapter,
  // Each module's plugin declares where it runs (`PLUGIN_ORDER`); a plugin
  // without an `order`, such as the SMS one, runs where it is listed.
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, '../public/media') },
      // The site's storage adapters (`adapters/storage.ts`).
      storage,
    }),
    // Mail queued in a request is sent by Next's `after` once the response is
    // out; the scheduled job run (`vercel.json`) sends what a request did not.
    messagingPlugin({
      mail: {
        afterResponse: after,
        bulk: bulkMailer,
        sender: {
          address: process.env.EMAIL_FROM_ADDRESS,
          name: process.env.EMAIL_FROM_NAME,
        },
        sink: process.env.EMAIL_SINK_DIR,
      },
      site: mailSite(config),
    }),
    // No SMS plugin without a gateway, so the account page shows the channel
    // as off. No log collection: it would hold every one-time code sent.
    ...(smsAdapter
      ? [
          smsPlugin({
            adapter: smsAdapter,
            collections: { logs: false },
            widgets: false,
          }),
        ]
      : []),
    // The Stripe keys are read from `.env` here and nowhere else; the payments
    // inbox reads the export of this site's bank (`bank`, above).
    paymentPlugin({
      access: createRolePermissions(PAYMENT_PERMISSIONS),
      // Who the organization is on a check, as the locations say.
      payee: getOrganizationIdentity,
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
      // Where people send money outside Stripe, for the invented organization;
      // a site replaces each row with its own, effective at the next deploy.
      waysToPay: [
        { handle: 'giving@example.org', method: 'zelle' },
        { method: 'check', payee: 'Example Organization' },
      ],
    }),
    // The profile module reads no environment variable: its options are read
    // from `.env` here, each as the boot report reads it.
    profilePlugin({
      access: createRolePermissions(PROFILE_PERMISSIONS),
      address: {
        google: {
          apiKey: getGoogleMapsApiKey(),
          uspsCass: isUspsCassEnabled(),
        },
      },
      // For the browser tests of an uploaded picture alone
      // (`test/e2e/avatar-upload.e2e.spec.ts`): the starter takes none.
      avatars: { upload: process.env.E2E_AVATAR_UPLOAD === 'true' },
      // For the browser tests of the consent box alone
      // (`test/e2e/phone-consent.e2e.spec.ts`): the starter asks for none.
      ...(process.env.E2E_SMS_CONSENT
        ? { sms: { consent: { words: { en: process.env.E2E_SMS_CONSENT } } } }
        : {}),
      auth: {
        baseUrl: siteUrl,
        secret: process.env.BETTER_AUTH_SECRET,
        trustedOrigins: previewOrigins,
        ipAddress: {
          ipAddressHeaders: parseEnvList(process.env.AUTH_IP_ADDRESS_HEADERS),
          trustedProxies: parseEnvList(process.env.AUTH_TRUSTED_PROXIES),
        },
      },
      crypto: {
        encryptionKeys: parseEnvList(process.env.FIELD_ENCRYPTION_KEYS),
      },
      documents: {
        staticDir: path.resolve(dirname, '../private-uploads/documents'),
      },
      recovery: {
        windowDays: parseEnvNumber(process.env.ACCOUNT_RECOVERY_WINDOW_DAYS),
      },
      signup: {
        defaultPostLoginPath: parseEnvRedirectPath(
          process.env.AUTH_DEFAULT_POST_LOGIN_PATH,
        ),
        defaultTimezone: parseEnvTimezone(process.env.AUTH_DEFAULT_TIMEZONE),
        requireFirstName: parseEnvBoolean(process.env.AUTH_REQUIRE_FIRST_NAME),
      },
      site: { defaultCountry: getDefaultCountry(config.site.country) },
      social: {
        apple: oauth(
          process.env.APPLE_CLIENT_ID,
          process.env.APPLE_CLIENT_SECRET,
          {
            relayRegistered: parseEnvBoolean(
              process.env.APPLE_RELAY_REGISTERED,
            ),
          },
        ),
        google: oauth(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET,
        ),
      },
      captcha: signUpCaptcha,
      currentTermsVersion: getTermsVersion,
      memberPolicy,
      records: PRAVAHA_RECORDS,
      recordLabels: PRAVAHA_RECORD_LABELS,
      incidentalRecords: PRAVAHA_INCIDENTAL_RECORDS,
    }),
    // The album photos live outside `public/`, as the publication files do:
    // they are served through Payload's file route, which checks read access.
    ...content({
      access: {
        ...createRolePermissions(CONTENT_PERMISSIONS),
        ...audiencesByRoles,
      },
      revalidate: nextRevalidate,
      captcha: { verify },
      notify: {
        legal: createHolderRecipients(CONTENT_PERMISSIONS.updateLegalDocuments),
      },
      // The platform's policy, reserved paths and site identity, which the
      // legal documents, pages, redirects and page metadata read.
      legal: { policy: getPolicy },
      reservedPathOwner: findReservedPathOwner,
      site: { identity: getSiteIdentity },
      preview: { secret: process.env.PREVIEW_SECRET },
      albums: { staticDir: path.resolve(dirname, '../album-photos') },
      // A post names its authors by their biographies, by a printed name
      // for a contributor who has none, or both.
      byline: { posts: 'mixed' },
      records: { languages: markedLanguages },
      // For `test/e2e/footnotes.e2e.spec.ts`: the starter offers none.
      footnotes: process.env.E2E_FOOTNOTES === 'true',
      // Terms with a short meaning, which an author marks in a text.
      glossary: true,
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
      access: createRolePermissions(PUBLICATION_PERMISSIONS),
      files: { staticDir: path.resolve(dirname, '../publication-files') },
    }),
    subscriptionPlugin({
      access: createRolePermissions(SUBSCRIPTION_PERMISSIONS),
      replyTo: process.env.EMAIL_REPLY_TO,
      webhook: { secret: process.env.RESEND_WEBHOOK_SECRET },
      blocks: contentEmailBlocks,
      captcha: { verify },
      // Events mail as posts do, with a reminder to whoever has not
      // registered.
      collections: ['posts', 'events'],
      // A subscription records the privacy policy it was asked under, and
      // every issue prints the organization's postal address.
      currentNoticeVersion: getPrivacyVersion,
      postalAddress: getOrganizationIdentity,
    }),
    // Pages, posts and albums may name the place they are about, a facility
    // stands in one, and a timeline entry belongs to one's history.
    locationPlugin({
      access: createRolePermissions(LOCATION_PERMISSIONS),
      revalidate: nextRevalidate,
      address: {
        defaultCountry: getDefaultCountry(config.site.country),
        google: {
          apiKey: getGoogleMapsApiKey(),
          uspsCass: isUspsCassEnabled(),
        },
      },
      collections: [
        'pages',
        'posts',
        'facilities',
        'albums',
        'timeline-entries',
      ],
      // A legal entity's signature, encrypted with the profile module's keys.
      crypto: {
        encryptionKeys: parseEnvList(process.env.FIELD_ENCRYPTION_KEYS),
      },
    }),
    donationPlugin({
      access: createRolePermissions(DONATION_PERMISSIONS),
      captcha: { verify },
      currency: config.currency,
      letter: { logo: path.resolve(dirname, '../public/logo-light.svg') },
      notify: {
        failedPayments: createHolderRecipients(
          PAYMENT_PERMISSIONS.reconcilePayments,
        ),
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
      access: createRolePermissions(RESERVATION_PERMISSIONS, {
        byLocation: RESERVATION_LOCATION_PERMISSIONS,
      }),
      notify: {
        bookings: createHolderRecipients(
          RESERVATION_PERMISSIONS.manageBookings,
          RESERVATION_PERMISSIONS.coordinateEventsAt,
        ),
        stays: createHolderRecipients(
          RESERVATION_PERMISSIONS.confirmStays,
          RESERVATION_PERMISSIONS.coordinateStaysAt,
        ),
      },
      stays: true,
      captcha: { verify },
      checkInOpensMinutesBefore: parseEnvCount(
        process.env.RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE,
      ),
      currency: config.currency,
      deadlines: {
        reminderHoursBefore: parseEnvCount(
          process.env.RESERVATION_REMINDER_HOURS_BEFORE,
        ),
        selfServiceHours: parseEnvCount(
          process.env.RESERVATION_SELF_SERVICE_DEADLINE_HOURS,
        ),
      },
      largestParty: parseEnvCount(process.env.RESERVATION_LARGEST_PARTY),
      links: { donate: `/${DONATION_SEGMENT}` },
      ageOfMajority: memberPolicy.ageOfMajority,
      // The wallets this site set (`adapters/wallets.ts`), and the
      // logo a pass shows, which is its icon too.
      wallet: {
        apple: appleWallet,
        google: googleWallet,
        logo: path.resolve(dirname, '../public/logo-light.svg'),
      },
    }),
    // Orders collected in person may be paid when they are collected.
    storePlugin({
      access: createRolePermissions(STORE_PERMISSIONS),
      revalidate: nextRevalidate,
      captcha: { verify },
      notify: {
        orders: createHolderRecipients(STORE_PERMISSIONS.manageOrders),
      },
      currency: config.currency,
      // Every order asks the buyer to accept the published terms of use.
      currentTermsVersion: getTermsVersion,
      payAtPickup: true,
      // One flat rate for every country, labeled in each locale; `taxRates`
      // and `volumeTiers` are options too. A change applies at the next deploy.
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
        glossary: { requiresPublished: true },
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
