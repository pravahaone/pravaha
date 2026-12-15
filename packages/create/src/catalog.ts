/**
 * A module a site may install, as the scaffold knows it: what it needs beside
 * it and which of `@pravahaone/next`'s view groups are its pages. The
 * scaffold holds this catalog itself, as `create-payload-app` holds its
 * database and storage adapters.
 */
export type PravahaModule = {
  /**
   * What the app lists for it beside its package: the Payload packages it
   * takes as peers beyond every app's, and what the module's admin
   * components, which the import map names, and the app's own files import.
   */
  appDependencies: readonly string[]
  /**
   * Whether every site has it: the root layout's frame and the admin panel need
   * it.
   */
  base: boolean
  /** Whether it ships next-intl messages (`<package>/messages`). */
  messages: boolean
  /** The modules it needs installed beside it, as its package declares. */
  needs: readonly ModuleName[]
  /** Its package. */
  package: `@pravahaone/payload-${string}`
  /** One line for the prompt. */
  summary: string
  /** Whether Next compiles its TypeScript source (`transpilePackages`). */
  transpile: boolean
  /** The groups of `@pravahaone/next/views` that are its pages. */
  views: readonly string[]
}

/**
 * A module's name: its folder under `plugins/packages/`, and its package's
 * after `@pravahaone/payload-`.
 */
export type ModuleName =
  | 'content'
  | 'donation'
  | 'location'
  | 'messaging'
  | 'payment'
  | 'profile'
  | 'publication'
  | 'reservation'
  | 'store'
  | 'subscription'
  | 'translate'

/** Every module the scaffold offers. */
export const MODULES: Readonly<Record<ModuleName, PravahaModule>> = {
  content: {
    appDependencies: [
      '@payloadcms/plugin-form-builder',
      '@payloadcms/plugin-redirects',
      '@payloadcms/plugin-search',
      '@payloadcms/plugin-seo',
      '@payloadcms/transformer-sharp',
    ],
    base: true,
    messages: true,
    needs: ['messaging'],
    package: '@pravahaone/payload-content',
    summary: 'pages, posts, albums, media, search, the header and footer',
    transpile: true,
    views: ['content', 'site'],
  },
  donation: {
    appDependencies: [],
    base: false,
    messages: true,
    needs: ['location', 'messaging', 'payment'],
    package: '@pravahaone/payload-donation',
    summary: 'one-time and recurring donations, and receipts',
    transpile: false,
    views: ['donation'],
  },
  location: {
    appDependencies: [],
    base: false,
    messages: true,
    needs: ['content', 'messaging'],
    package: '@pravahaone/payload-location',
    summary: 'places with pages, hours and a contact card',
    transpile: false,
    views: ['location'],
  },
  messaging: {
    appDependencies: [
      '@elghaied/payload-plugin-sms',
      '@payloadcms/email-nodemailer',
      '@payloadcms/email-resend',
      'twilio',
    ],
    base: true,
    messages: false,
    needs: [],
    package: '@pravahaone/payload-messaging',
    summary: 'mail and text delivery',
    transpile: false,
    views: [],
  },
  payment: {
    appDependencies: ['stripe'],
    base: false,
    messages: true,
    needs: ['messaging'],
    package: '@pravahaone/payload-payment',
    summary: 'the card processor and the payments inbox',
    transpile: false,
    views: [],
  },
  profile: {
    appDependencies: [
      '@better-auth/passkey',
      '@delmaredigital/payload-better-auth',
      'better-auth',
    ],
    base: true,
    messages: true,
    needs: ['messaging'],
    package: '@pravahaone/payload-profile',
    summary: 'accounts, sign-in and the member area',
    transpile: false,
    views: ['account', 'auth'],
  },
  publication: {
    appDependencies: [],
    base: false,
    messages: true,
    needs: ['content'],
    package: '@pravahaone/payload-publication',
    summary: 'books and journals read online and downloaded',
    transpile: false,
    views: ['publication'],
  },
  reservation: {
    appDependencies: ['payload-reserve'],
    base: false,
    messages: true,
    needs: ['content', 'location', 'messaging', 'payment'],
    package: '@pravahaone/payload-reservation',
    summary: 'events, registrations, stays and their desks',
    transpile: false,
    views: ['reservation'],
  },
  store: {
    appDependencies: ['@payloadcms/plugin-ecommerce'],
    base: false,
    messages: true,
    needs: ['content', 'location', 'messaging', 'payment'],
    package: '@pravahaone/payload-store',
    summary: 'a storefront with orders, pickup and shipping',
    transpile: false,
    views: ['store'],
  },
  subscription: {
    appDependencies: [],
    base: false,
    messages: true,
    needs: ['messaging'],
    package: '@pravahaone/payload-subscription',
    summary: 'newsletters and the member’s mail settings',
    transpile: false,
    views: ['newsletter'],
  },
  translate: {
    appDependencies: ['@google-cloud/translate'],
    base: false,
    messages: false,
    needs: [],
    package: '@pravahaone/payload-translate',
    summary: 'machine translation of localized content',
    transpile: true,
    views: [],
  },
}

/** What every app lists, whatever modules it installs. */
export const APP_DEPENDENCIES: readonly string[] = [
  // The storage adapters `adapters/storage.ts` picks between.
  '@aws-sdk/client-s3',
  '@icons-pack/react-simple-icons',
  '@jhb.software/payload-alt-text-plugin',
  '@pravahaone/core',
  '@pravahaone/next',
  '@pravahaone/payload-fields',
  '@pravahaone/theme',
  '@pravahaone/ui',
  '@payloadcms/db-postgres',
  '@payloadcms/live-preview-react',
  '@payloadcms/next',
  '@payloadcms/richtext-lexical',
  '@payloadcms/storage-s3',
  '@payloadcms/storage-vercel-blob',
  '@payloadcms/translations',
  '@payloadcms/ui',
  '@tanstack/react-query',
  'cn',
  'cross-env',
  'geist',
  'graphql',
  'next',
  'next-intl',
  'payload',
  'react',
  'react-day-picker',
  'react-dom',
  'sharp',
]

/** The modules by name, in a stable order. */
export const MODULE_NAMES = Object.keys(MODULES).sort() as ModuleName[]

/**
 * Returns the modules a site that chose `chosen` installs: the base modules,
 * the chosen ones, and every module any of them needs, in name order.
 */
export const getClosure = (chosen: readonly ModuleName[]): ModuleName[] => {
  const installed = new Set<ModuleName>()
  const add = (name: ModuleName) => {
    if (installed.has(name)) return
    installed.add(name)
    for (const needed of MODULES[name].needs) add(needed)
  }
  for (const name of MODULE_NAMES) if (MODULES[name].base) add(name)
  for (const name of chosen) add(name)
  return MODULE_NAMES.filter((name) => installed.has(name))
}

/**
 * Returns the module whose pages a view group is, or undefined for a group
 * no module owns.
 */
export const getModuleForView = (group: string): ModuleName | undefined =>
  MODULE_NAMES.find((name) => MODULES[name].views.includes(group))
