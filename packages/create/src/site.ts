import { APP_DEPENDENCIES, MODULE_NAMES, MODULES } from './catalog'
import type { Installed } from './layout-files'
import type { OwnPalette } from './palette'
import type { OwnedRenderer } from './resolve-owned-renderers'
import { LINT_PLUGIN, STYLESHEET, type Tools } from './template'

/** The settings a site is scaffolded with. */
export type Site = {
  /**
   * Whether signed-in staff may connect an AI agent (MCP), which drafts posts
   * as its person, and whether it may also publish and delete them where its
   * person may; absent, agents are off.
   */
  agents?: { publish: boolean }
  /**
   * Its brand color, `#rrggbb` or OKLCH `L,C,H`, which its own palette is
   * generated from; the default theme's when absent.
   */
  brand?: string
  /** The currency it sells and takes donations in, an ISO 4217 code. */
  currency: string
  /** Its default language, one of `locales`. */
  defaultLocale: string
  /** The languages it publishes in, as BCP 47 codes. */
  locales: readonly string[]
  /** Its package's name. */
  name: string
  /** Its IANA time zone. */
  timezone: string
}

/** Returns `text` as a single-quoted TypeScript string. */
const quoted = (text: string) =>
  `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`

/**
 * Returns a locale's badge for compact switchers: its language subtag, where
 * that is two or three letters (core allows three) and no other locale
 * chosen shares it; otherwise none, and the switcher shows the code.
 */
const getModuleBadge = (
  code: string,
  codes: readonly string[],
): string | undefined => {
  const language = code.split('-')[0]!
  const shared = codes.filter((other) => other.split('-')[0] === language)
  return language.length <= 3 && shared.length === 1
    ? language.toUpperCase()
    : undefined
}

const label = (code: string) =>
  new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code

/**
 * Whether a language is written right to left, as the runtime knows it.
 * TypeScript declares `getTextInfo` in its `esnext.intl` library; this
 * package compiles with `ES2022`, which leaves it out, so the cast names
 * it.
 */
const isRightToLeft = (code: string) =>
  (
    new Intl.Locale(code) as Intl.Locale & {
      getTextInfo: () => { direction: string }
    }
  ).getTextInfo().direction === 'rtl'

/** Returns the site's palette entry, as `theme.palettes` lists it. */
const paletteEntry = ({ colors, label, value }: OwnPalette['declared']) =>
  `      {
        value: ${quoted(value)},
        label: ${quoted(label)},
        colors: {
${Object.entries(colors)
  .map(
    ([token, hex]) =>
      `          ${/^[a-z]+$/.test(token) ? token : quoted(token)}: ${quoted(hex)},`,
  )
  .join('\n')}
        },
      },`

/**
 * Returns `access.agents`: what an agent a person connects reaches, as that
 * person.
 */
const agentsEntry = ({ publish }: { publish: boolean }) =>
  publish
    ? `  access: {
    // An AI agent a person connects drafts, publishes and deletes posts and
    // reads tags and media, as that person and only where that person may
    // (\`agents()\` in payload.config.ts mounts it).
    agents: {
      write: ['posts'],
      read: ['tags', 'media'],
      publish: ['posts'],
      delete: ['posts'],
    },
  },
`
    : `  access: {
    // An AI agent a person connects drafts posts and reads tags and media,
    // as that person; it publishes and deletes nothing (\`agents()\` in
    // payload.config.ts mounts it).
    agents: { write: ['posts'], read: ['tags', 'media'] },
  },
`

/**
 * Returns `pravaha.config.ts`: the site's languages, time zone, currency and
 * theme, its own palette declared, and what an agent reaches.
 */
export const buildPravahaConfigFile = (
  site: Site,
  palette: OwnPalette['declared'],
): string => `import { defineConfig } from '@pravahaone/core'

/**
 * This site's structural configuration: what the compiler can know
 * about, such as the locales, the currency, the theme and the roles. The
 * age rules for members are the profile plugin's \`memberPolicy\` in
 * \`payload.config.ts\`. Secrets and
 * per-environment values stay in the environment; editorial content stays
 * in the CMS. \`payload.config.ts\` composes the platform from this file.
 */
export default defineConfig({
  site: {
    locales: [
${site.locales
  .map((code) => {
    const badge = getModuleBadge(code, site.locales)
    return `      { code: ${quoted(code)}, label: ${quoted(label(code))}${badge ? `, badge: ${quoted(badge)}` : ''}${isRightToLeft(code) ? ', rtl: true' : ''} },`
  })
  .join('\n')}
    ],
    defaultLocale: '${site.defaultLocale}',
    timezone: '${site.timezone}',
  },
  currency: '${site.currency}',
  theme: {
    identity: 'civic',
    palette: ${quoted(palette.value)},
    // Its CSS is src/app/(frontend)/palette.css; mail reads these colors.
    palettes: [
${paletteEntry(palette)}
    ],
  },
${site.agents ? agentsEntry(site.agents) : ''}})
`

const staticDir = (folder: string) =>
  `staticDir: path.resolve(dirname, '../${folder}')`

/**
 * Returns `payload.config.ts`: the platform, every installed module's
 * plugin, and the agent endpoint when agents are on.
 */
export const buildPayloadConfigFile = (
  installed: Installed,
  { agents = false, stays = false }: { agents?: boolean; stays?: boolean } = {},
): string => {
  const has = (name: Parameters<Installed['has']>[0]) => installed.has(name)
  // The modules whose collections translation keeps in sync, as installed.
  const translated = (
    ['content', 'location', 'publication', 'reservation', 'store'] as const
  ).filter(has)
  const plugins = [
    `...pravaha(config, { media: { ${staticDir('public/media')} }, storage }),`,
    `messagingPlugin({ mail: { afterResponse: after, bulk: bulkMailer, sender: { address: process.env.EMAIL_FROM_ADDRESS, name: process.env.EMAIL_FROM_NAME }, sink: process.env.EMAIL_SINK_DIR }, site: mailSite(config) }),`,
    // No SMS plugin without a gateway, so the account page says texts are off;
    // no log, which would hold every code sent.
    '...(smsAdapter ? [smsPlugin({ adapter: smsAdapter, collections: { logs: false }, widgets: false })] : []),',
    has('payment') &&
      `paymentPlugin({ access: createRolePermissions(PAYMENT_PERMISSIONS), ${has('location') ? 'payee: getOrganizationIdentity, ' : ''}processors: process.env.STRIPE_SECRET_KEY ? [stripeAdapter({ publishableKey: process.env.STRIPE_PUBLISHABLE_KEY, secretKey: process.env.STRIPE_SECRET_KEY, webhookSecret: process.env.STRIPE_WEBHOOK_SECRET })] : [], currency: config.currency }),`,
    `profilePlugin({ access: createRolePermissions(PROFILE_PERMISSIONS), address: { google: { apiKey: getGoogleMapsApiKey(), uspsCass: isUspsCassEnabled() } }, auth: { baseUrl: siteUrl, secret: process.env.BETTER_AUTH_SECRET, trustedOrigins: previewOrigins, ipAddress: { ipAddressHeaders: parseEnvList(process.env.AUTH_IP_ADDRESS_HEADERS), trustedProxies: parseEnvList(process.env.AUTH_TRUSTED_PROXIES) } }, crypto: { encryptionKeys: parseEnvList(process.env.FIELD_ENCRYPTION_KEYS) }, documents: { ${staticDir('private-uploads/documents')} }, recovery: { windowDays: parseEnvNumber(process.env.ACCOUNT_RECOVERY_WINDOW_DAYS) }, signup: { defaultPostLoginPath: parseEnvRedirectPath(process.env.AUTH_DEFAULT_POST_LOGIN_PATH), defaultTimezone: parseEnvTimezone(process.env.AUTH_DEFAULT_TIMEZONE), requireFirstName: parseEnvBoolean(process.env.AUTH_REQUIRE_FIRST_NAME) }, site: { defaultCountry: getDefaultCountry(config.site.country) }, social: { apple: oauth(process.env.APPLE_CLIENT_ID, process.env.APPLE_CLIENT_SECRET, { relayRegistered: parseEnvBoolean(process.env.APPLE_RELAY_REGISTERED) }), google: oauth(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET) }, captcha: signUpCaptcha, currentTermsVersion: getTermsVersion, memberPolicy, records: PRAVAHA_RECORDS, recordLabels: PRAVAHA_RECORD_LABELS, incidentalRecords: PRAVAHA_INCIDENTAL_RECORDS }),`,
    `...content({ preview: { secret: process.env.PREVIEW_SECRET }, access: { ...createRolePermissions(CONTENT_PERMISSIONS), ...audiencesByRoles }, revalidate: nextRevalidate, captcha: { verify }, notify: { legal: createHolderRecipients(CONTENT_PERMISSIONS.updateLegalDocuments) }, legal: { policy: getPolicy }, reservedPathOwner: findReservedPathOwner, site: { identity: getSiteIdentity }, albums: { ${staticDir('album-photos')} }, records: { languages: markedLanguages }, glossary: true }),`,
    has('publication') &&
      `publicationPlugin({ access: createRolePermissions(PUBLICATION_PERMISSIONS), files: { ${staticDir('publication-files')} } }),`,
    has('subscription') &&
      `subscriptionPlugin({ replyTo: process.env.EMAIL_REPLY_TO, webhook: { secret: process.env.RESEND_WEBHOOK_SECRET }, access: createRolePermissions(SUBSCRIPTION_PERMISSIONS), blocks: contentEmailBlocks, captcha: { verify }, collections: ${has('reservation') ? "['posts', 'events']" : "['posts']"}, currentNoticeVersion: getPrivacyVersion${has('location') ? ', postalAddress: getOrganizationIdentity' : ' /* postalAddress: the lines of the postal address every mailing must print; the location module supplies them when installed */'} }),`,
    has('location') &&
      `locationPlugin({ access: createRolePermissions(LOCATION_PERMISSIONS), revalidate: nextRevalidate, address: { defaultCountry: getDefaultCountry(config.site.country), google: { apiKey: getGoogleMapsApiKey(), uspsCass: isUspsCassEnabled() } }, collections: ['pages', 'posts', 'facilities', 'albums', 'timeline-entries'], crypto: { encryptionKeys: parseEnvList(process.env.FIELD_ENCRYPTION_KEYS) } }),`,
    has('donation') &&
      `donationPlugin({ access: createRolePermissions(DONATION_PERMISSIONS), captcha: { verify }, currency: config.currency, notify: { failedPayments: createHolderRecipients(PAYMENT_PERMISSIONS.reconcilePayments) }, letter: { logo: path.resolve(dirname, '../public/logo-light.svg') } }),`,
    has('reservation') &&
      `reservationPlugin({ access: createRolePermissions(RESERVATION_PERMISSIONS, { byLocation: RESERVATION_LOCATION_PERMISSIONS }), ageOfMajority: memberPolicy.ageOfMajority, captcha: { verify }, checkInOpensMinutesBefore: parseEnvCount(process.env.RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE), deadlines: { reminderHoursBefore: parseEnvCount(process.env.RESERVATION_REMINDER_HOURS_BEFORE), selfServiceHours: parseEnvCount(process.env.RESERVATION_SELF_SERVICE_DEADLINE_HOURS) }, largestParty: parseEnvCount(process.env.RESERVATION_LARGEST_PARTY), notify: { bookings: createHolderRecipients(RESERVATION_PERMISSIONS.manageBookings, RESERVATION_PERMISSIONS.coordinateEventsAt)${stays ? ', stays: createHolderRecipients(RESERVATION_PERMISSIONS.confirmStays, RESERVATION_PERMISSIONS.coordinateStaysAt) }, stays: true' : ' }'}, currency: config.currency, ${has('donation') ? 'links: { donate: `/${DONATION_SEGMENT}` }, ' : ''}wallet: { apple: appleWallet, google: googleWallet, logo: path.resolve(dirname, '../public/logo-light.svg') } }),`,
    has('store') &&
      `storePlugin({ access: createRolePermissions(STORE_PERMISSIONS), revalidate: nextRevalidate, captcha: { verify }, currency: config.currency, currentTermsVersion: getTermsVersion, notify: { orders: createHolderRecipients(STORE_PERMISSIONS.manageOrders) } /* the shipping rates (shippingRates), tax rates (taxRates) and volume discount (volumeTiers) are options; with no shipping rate an order is picked up; a change is a deploy */ }),`,
    'searchIndex,',
    has('translate') &&
      `translatePlugin({ collections: { ${translated.map((name) => `...PRAVAHA_TRANSLATABLE.${name}.collections`).join(', ')}, glossary: { requiresPublished: true } }, globals: { ...PRAVAHA_TRANSLATABLE.core.globals, ...PRAVAHA_TRANSLATABLE.content.globals }, provider: process.env.GOOGLE_TRANSLATE_PROJECT_ID?.trim() ? googleCloudTranslate({ credentials: process.env.GOOGLE_TRANSLATE_CREDENTIALS_JSON, projectId: process.env.GOOGLE_TRANSLATE_PROJECT_ID.trim() }) : undefined }),`,
    agents && 'agents(),',
  ].filter(Boolean)
  const imports = [
    "import path from 'path'",
    "import { fileURLToPath } from 'url'",
    "import { after } from 'next/server'",
    "import config from '@/pravaha.config'",
    "import { ADMIN_ROUTE } from '@/routes'",
    '',
    "import { smsPlugin } from '@elghaied/payload-plugin-sms'",
    '',
    "import { en } from '@payloadcms/translations/languages/en'",
    "import { es } from '@payloadcms/translations/languages/es'",
    "import { buildConfig } from 'payload'",
    '',
    `import { CONTENT_PERMISSIONS, content, ${has('subscription') ? 'getPrivacyVersion, ' : ''}getTermsVersion, searchIndex } from '@pravahaone/payload-content'`,
    has('subscription') &&
      "import { contentEmailBlocks } from '@pravahaone/payload-content/email'",
    "import { audiencesByRoles, createRolePermissions } from '@pravahaone/core/access'",
    agents && "import { agents } from '@pravahaone/core/agents'",
    "import { turnstileCaptcha } from '@pravahaone/core/captcha'",
    "import { defaultEditor } from '@pravahaone/core/editor'",
    `import { parseEnvBoolean, ${has('reservation') ? 'parseEnvCount, ' : ''}parseEnvList, parseEnvNumber, parseEnvRedirectPath, parseEnvTimezone, isUspsCassEnabled, getGoogleMapsApiKey, getPayloadServerUrl, getSiteOrigins } from '@pravahaone/core/env'`,
    "import { getDefaultCountry } from '@pravahaone/core/lib'",
    `import { createHolderRecipients, mailSite, getPolicy, pravaha, PRAVAHA_INCIDENTAL_RECORDS, PRAVAHA_RECORD_LABELS, PRAVAHA_RECORDS${has('translate') ? ', PRAVAHA_TRANSLATABLE' : ''}, findReservedPathOwner, getSiteIdentity } from '@pravahaone/core/plugin'`,
    has('donation') &&
      `import { DONATION_PERMISSIONS, ${has('reservation') ? 'DONATION_SEGMENT, ' : ''}donationPlugin } from '@pravahaone/payload-donation'`,
    has('location') &&
      `import { LOCATION_PERMISSIONS, locationPlugin${has('payment') || has('subscription') ? ', getOrganizationIdentity' : ''} } from '@pravahaone/payload-location'`,
    "import { nextRevalidate } from '@pravahaone/next/revalidate'",
    "import { messagingPlugin } from '@pravahaone/payload-messaging'",
    has('payment') &&
      "import { PAYMENT_PERMISSIONS, paymentPlugin } from '@pravahaone/payload-payment'",
    has('payment') &&
      "import { stripeAdapter } from '@pravahaone/payload-payment/stripe'",
    "import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'",
    has('publication') &&
      "import { PUBLICATION_PERMISSIONS, publicationPlugin } from '@pravahaone/payload-publication'",
    has('reservation') &&
      "import { RESERVATION_PERMISSIONS, RESERVATION_LOCATION_PERMISSIONS, reservationPlugin } from '@pravahaone/payload-reservation'",
    has('store') &&
      "import { STORE_PERMISSIONS, storePlugin } from '@pravahaone/payload-store'",
    has('subscription') &&
      "import { SUBSCRIPTION_PERMISSIONS, subscriptionPlugin } from '@pravahaone/payload-subscription'",
    has('translate') &&
      "import { translatePlugin } from '@pravahaone/payload-translate'",
    has('translate') &&
      "import { googleCloudTranslate } from '@pravahaone/payload-translate/google-cloud'",
    '',
    "import { bulkMailer, databaseAdapter, emailAdapter, smsAdapter, storage } from '@/adapters/adapters'",
    has('reservation') &&
      "import { appleWallet, googleWallet } from '@/adapters/wallets'",
  ].filter((line) => line !== false)
  return `${imports.join('\n')}

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Turnstile on \`TURNSTILE_SECRET_KEY\`, the captcha the plugins take as the
// site's: Better Auth's options for sign-up, and the check a visitor's forms
// answer.
const { auth: signUpCaptcha, verify } = turnstileCaptcha({ origins: getSiteOrigins(process.env), secretKey: process.env.TURNSTILE_SECRET_KEY })

// The site's address, and a preview's second one, which accounts are served
// at too.
const [siteUrl, ...previewOrigins] = getSiteOrigins(process.env)

// The languages a run of rich text, a name in its own script and a
// quote's original may be marked in, each labeled in its own language.
// None to start with: list your site's.
const markedLanguages: { label: string; value: string }[] = [
  // { label: 'Français', value: 'fr' },
]

${
  has('profile') || has('reservation')
    ? `// Legal thresholds, kept in source with the rest of the config: the account
// plugin's, and the age reservation counts a guest a minor below. A site
// that serves only the United States may set \`minimumAge\` to 13.
const memberPolicy = {
  ageOfMajority: 18,
  collectBirthdate: false,
  minimumAge: 16,
  restrictMinorAccounts: true,
}

`
    : ''
}/** A sign-in provider, on only with both of its values. */
const oauth = <More extends object>(
  clientId?: string,
  clientSecret?: string,
  more?: More,
) => (clientId && clientSecret ? { clientId, clientSecret, ...more } : undefined)

export default buildConfig({
  admin: {
    importMap: { baseDir: path.resolve(dirname) },
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },
  // The staff panel's path, which the proxy and the route directory
  // (\`app/(payload)/admin\`) read too.
  routes: { admin: ADMIN_ROUTE },
  // The panel's languages: English, the fallback, and Spanish, which
  // Payload and the plugins both word the panel in.
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en, es },
  },
  editor: defaultEditor({ languages: markedLanguages.map(({ label, value }) => ({ name: label, value })), linkCollections: ['pages', 'posts', 'glossary'] }),
  db: databaseAdapter,
  serverURL: getPayloadServerUrl(process.env),
  cors: getSiteOrigins(process.env),
  // The origins a signed-in request may come from; the session cookie from
  // any other reads as signed out.
  csrf: getSiteOrigins(process.env),
  email: emailAdapter,
  // Each plugin declares where it runs, so the list is in no load-bearing
  // order.
  plugins: [
${plugins.map((plugin) => `    ${plugin}`).join('\n')}
  ],
  secret: process.env.PAYLOAD_SECRET,
  // Payload sends its makers no usage data; remove the line to send it.
  telemetry: false,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
`
}

/**
 * Returns `calendar-locales.tsx`: the birthdate calendar's locale for each
 * of the site's languages that react-day-picker has one for, by the
 * language's own code, else by the language without its region. `known` is
 * each of its exports' names by its code. English is the calendar's own.
 */
export const buildCalendarLocalesFile = (
  locales: readonly string[],
  known: Readonly<Record<string, string>>,
): string => {
  const found = locales.flatMap((code) => {
    const name = known[code] ?? known[code.split('-')[0] ?? '']
    return name ? [{ code, name }] : []
  })
  const names = [...new Set(found.map(({ name }) => name))].sort()
  const entries = found.map(({ code, name }) =>
    code === name ? name : `${quoted(code)}: ${name}`,
  )
  return `'use client'

import type { ReactNode } from 'react'
${names.length > 0 ? `import { ${names.join(', ')} } from 'react-day-picker/locale'\n` : ''}
import { CalendarLocalesProvider } from '@pravahaone/next/profile'

/**
 * The birthdate calendar's month names and labels in the site's languages.
 * English is the calendar's own. A language added to \`pravaha.config.ts\` is
 * added here too, from \`react-day-picker/locale\`, or its calendar reads in
 * English.
 */
const locales = {${entries.length > 0 ? ` ${entries.join(', ')} ` : ''}}

export const CalendarLocales = ({ children }: { children: ReactNode }) => (
  <CalendarLocalesProvider locales={locales}>{children}</CalendarLocalesProvider>
)
`
}

/** Returns `renderers.ts`: how the site's blocks are drawn, by block slug. */
export const buildRenderersFile = (
  installed: Installed,
  renderers: readonly OwnedRenderer[] = [],
): string => {
  const location = installed.has('location')
  const subscription = installed.has('subscription')
  const entries = (kind: OwnedRenderer['kind']) =>
    renderers.filter((renderer) => renderer.kind === kind)
  const blocks = [
    ...(location ? ['locationHeader: LocationHeaderBlock'] : []),
    ...(subscription
      ? [
          'newsletterSignup: { component: NewsletterSignupBlock, payload: true }',
        ]
      : []),
    ...entries('blocks').map(
      (renderer) => `${renderer.key}: ${renderer.export}`,
    ),
  ]
  const heros = entries('heros').map(
    (renderer) => `${renderer.key}: ${renderer.export}`,
  )
  const variants = new Map<string, string[]>()
  for (const renderer of entries('listingViews')) {
    variants.set(renderer.key, [
      ...(variants.get(renderer.key) ?? []),
      `${renderer.variant}: ${renderer.export}`,
    ])
  }
  const views = [...variants].map(
    ([view, rows]) => `${view}: { ${rows.join(', ')} }`,
  )
  const map = (name: string, rows: readonly string[]) =>
    rows.length
      ? `  ${name}: {\n${rows.map((row) => `    ${row},`).join('\n')}\n  },\n`
      : ''
  const imports = renderers
    .map(
      (renderer) => `import { ${renderer.export} } from '${renderer.module}'\n`,
    )
    .sort()
    .join('')
  return `import { defineRenderers } from '@pravahaone/next/content'
${location ? "import { LocationHeaderBlock } from '@pravahaone/next/location'\n" : ''}${subscription ? "import { NewsletterSignupBlock } from '@pravahaone/next/subscription'\n" : ''}${imports ? `\n${imports}` : ''}
/**
 * How this site's blocks are drawn: a block named here draws with
 * the component given, and every other as the content module draws it.
 * Every route that renders content hands this registry to the views.${renderers.length ? "\n * The renderers under `@/components/pravaha` are the site's own copies." : ''}
 */
export const sections = defineRenderers({
${map('blocks', blocks) || '  blocks: {},\n'}${map('heros', heros)}${map('listingViews', views)}})
`
}

/**
 * Returns `tsconfig.json` for an app two levels under the workspace's root. The
 * Payload command line runs through `tsx`, which applies these options
 * only to files the list matches, so the workspace's packages the config
 * loads from their source are listed for their JSX; the binding is not,
 * since the config never loads it, and `tsc` reaches what the app imports of
 * it. An installed module is a build, its JSX compiled already. `folderOf`
 * gives a package's folder from the app, wherever the workspace keeps it.
 */
export const buildTsconfigFile = (
  folderOf: (name: string) => string,
): string => {
  const folders = ['@pravahaone/core', '@pravahaone/theme', '@pravahaone/ui']
    .map(folderOf)
    .sort()
  return `${JSON.stringify(
    {
      extends: '@pravahaone/typescript-config/nextjs.json',
      compilerOptions: {
        paths: {
          '@/*': ['./src/*'],
          '@payload-config': ['./src/payload.config.ts'],
          '@pravahaone/ui/*': ['../../packages/ui/src/*'],
        },
      },
      include: [
        'next-env.d.ts',
        '.next/types/**/*.ts',
        '.next/dev/types/**/*.ts',
        'src/**/*.ts',
        'src/**/*.tsx',
        '*.ts',
        ...folders.map((folder) => `${folder}/src/**/*.tsx`),
      ],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`
}

/**
 * Returns `tsconfig.json` for a site outside a workspace: the workspace's
 * compiler options written out, since the package that holds them is not
 * published, and the site's own files alone.
 */
export const buildStandaloneTsconfigFile = (
  compilerOptions: Readonly<Record<string, unknown>>,
): string =>
  `${JSON.stringify(
    {
      compilerOptions: {
        ...compilerOptions,
        paths: {
          '@/*': ['./src/*'],
          '@payload-config': ['./src/payload.config.ts'],
        },
      },
      include: [
        'next-env.d.ts',
        '.next/types/**/*.ts',
        '.next/dev/types/**/*.ts',
        'src/**/*.ts',
        'src/**/*.tsx',
        '*.ts',
      ],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`

/**
 * Returns the entry stylesheet of a site outside a workspace: the kit's, and
 * each other installed package of the platform as a source for Tailwind,
 * which scans nothing under `node_modules` by itself. The kit's stylesheet
 * scans the kit. A package that ships a build is scanned there, one that
 * ships its source in `src`.
 */
export const buildGlobalsFile = (packages: readonly string[]): string => {
  const up = '../'.repeat(STYLESHEET.split('/').length - 1)
  const built = (name: string) =>
    name.startsWith('@pravahaone/payload-') || name === '@pravahaone/next'
  const sources = packages
    .filter((name) => name !== '@pravahaone/ui')
    .map(
      (name) =>
        `@source '${up}node_modules/${name}/${built(name) ? 'dist' : 'src'}';`,
    )
  return `@import '@pravahaone/ui/globals.css';

/* The classes of the installed packages, which Tailwind does not scan itself. */
${sources.join('\n')}
`
}

/** Returns the empty import map, which `payload generate:importmap` fills. */
export const buildImportMapFile = (): string => 'export const importMap = {}\n'

/**
 * Returns the empty migrations index, which `payload migrate:create` adds to.
 */
export const buildMigrationsFile = (): string =>
  'export const migrations = []\n'

/** The scripts every app has, as the reference app runs them. */
const SCRIPTS: Readonly<Record<string, string>> = {
  build:
    'node scripts/copy-maplibre-worker.mjs && cross-env NODE_OPTIONS=--no-deprecation payload build',
  check:
    'pnpm run check:types && pnpm run check:types:generated && pnpm run check:locales && pnpm run check:routes && pnpm run check:access && pnpm run check:migrations',
  'check:access': 'pnpm run payload access:check',
  'check:locales': 'pnpm run payload locales:check',
  'check:migrations': 'pnpm run payload migrate:check',
  'check:routes':
    'pnpm run payload routes:check --dir "src/app/(frontend)/[locale],src/app/(auth)/[locale]"',
  'check:types':
    'rm -rf .next/types .next/dev/types && cross-env NODE_OPTIONS=--no-deprecation next typegen && tsc --noEmit',
  'check:types:generated': 'pnpm run payload types:check',
  // The import map is filled first: Payload fills it on a build and on a
  // reload, not when the dev server starts, and the scaffold writes it empty.
  dev: 'node scripts/copy-maplibre-worker.mjs && cross-env NODE_OPTIONS=--no-deprecation payload generate:importmap && cross-env NODE_OPTIONS=--no-deprecation next dev',
  'generate:importmap':
    'cross-env NODE_OPTIONS=--no-deprecation payload generate:importmap',
  'generate:types':
    'cross-env NODE_OPTIONS=--no-deprecation payload generate:types',
  lint: 'oxlint',
  payload: 'cross-env NODE_OPTIONS=--no-deprecation payload',
  start: 'cross-env NODE_OPTIONS=--no-deprecation next start',
}

/**
 * The development tools only an app inside a workspace lists: its config
 * packages, which are not published.
 */
const WORKSPACE_ONLY: readonly string[] = [
  '@pravahaone/oxlint-config',
  '@pravahaone/typescript-config',
]

/** The development tools every app lists. */
const DEV_DEPENDENCIES: readonly string[] = [
  '@pravahaone/oxlint-config',
  '@pravahaone/typescript-config',
  '@tailwindcss/postcss',
  '@types/node',
  '@types/react',
  '@types/react-dom',
  'babel-plugin-react-compiler',
  'oxlint',
  'oxlint-tsgolint',
  'postcss',
  'tailwindcss',
  'typescript',
]

/**
 * Returns every package the app lists for what it installs, in name order;
 * with agents, Payload's MCP plugin, which the agent endpoint's import map
 * resolves from the app.
 */
export const getSiteDependencies = (
  installed: Installed,
  agents = false,
): string[] =>
  [
    ...APP_DEPENDENCIES,
    ...(agents ? ['@payloadcms/plugin-mcp'] : []),
    ...MODULE_NAMES.filter((name) => installed.has(name)).flatMap((name) => [
      MODULES[name].package,
      ...MODULES[name].appDependencies,
    ]),
  ].sort()

/**
 * Returns `package.json`, its ranges read from `specifiers` (the reference
 * app's inside the workspace), opted in to every workspace check
 * (`pravaha.guards: 'all'`). A site outside a workspace lists no config
 * package of the workspace, and the lint plugin its own lint config names.
 * It also pins `tools`, which inside a workspace the root does. Throws for a
 * package with no range.
 */
export const buildPackageJsonFile = (
  installed: Installed,
  site: Site,
  specifiers: Readonly<Record<string, string>>,
  owned: readonly string[] = [],
  { tools, workspace = true }: { tools?: Tools; workspace?: boolean } = {},
): string => {
  const range = (name: string) => {
    const specifier = specifiers[name]
    if (!specifier) throw new Error(`No range for ${name}.`)
    return specifier
  }
  const manifest = {
    name: site.name,
    version: '0.1.0',
    private: true,
    type: 'module',
    scripts: SCRIPTS,
    // An owned renderer imports its libraries itself, so the app lists them.
    dependencies: Object.fromEntries(
      [
        ...new Set([
          ...getSiteDependencies(installed, Boolean(site.agents)),
          ...owned,
        ]),
      ]
        .sort()
        .map((name) => [name, range(name)]),
    ),
    devDependencies: Object.fromEntries(
      (workspace
        ? DEV_DEPENDENCIES
        : [
            ...DEV_DEPENDENCIES.filter(
              (name) => !WORKSPACE_ONLY.includes(name),
            ),
            LINT_PLUGIN,
          ].sort()
      ).map((name) => [name, range(name)]),
    ),
    ...(tools
      ? {
          engines: { node: tools.node },
          packageManager: tools.packageManager,
        }
      : {}),
    pravaha: { guards: 'all' },
  }
  return `${JSON.stringify(manifest, null, 2)}\n`
}

/**
 * Returns whether `zone` is an IANA time zone this runtime knows. A raw
 * offset (`+05:30`), which `Intl` also takes, is no place's zone, and the
 * site's config refuses it: an offset starts with its sign, and no zone's
 * name does.
 */
export const isTimeZone = (zone: string): boolean => {
  if (/^[+-]/.test(zone)) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}
