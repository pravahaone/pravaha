import { beforeAll, describe, expect, it, vi } from 'vitest'

import type {
  Config,
  Field,
  Payload,
  SanitizedConfig,
  TaskConfig,
} from 'payload'
import { fieldAffectsData, fieldHasSubFields, tabHasName } from 'payload/shared'

import type { ConfigDomain } from '../src/env/report'

// Each test builds whole configs, which takes longer than vitest's five
// seconds while the workspace's suites run side by side.
vi.setConfig({ testTimeout: 60_000 })

/** What is off: `pravaha()` itself, or each module through its own option. */
type Off = { modules?: boolean; pravaha?: boolean }

/** The slugs of the modules a site installs beside `pravaha()`. */
const MODULES = [
  '@pravahaone/payload-content',
  '@pravahaone/payload-donation',
  '@pravahaone/payload-location',
  '@pravahaone/payload-messaging',
  '@pravahaone/payload-payment',
  '@pravahaone/payload-profile',
  '@pravahaone/payload-publication',
  '@pravahaone/payload-reservation',
  '@pravahaone/payload-store',
  '@pravahaone/payload-subscription',
  '@pravahaone/payload-translate',
]

/**
 * A site with every module and the agent endpoint, before its plugins run.
 * The modules' block configs are module constants that a first sanitize
 * marks, so each site loads every module afresh. The database adapter
 * connects only on init, which never runs.
 */
const siteOf = async ({
  modules = false,
  pravaha: off = false,
}: Off): Promise<Config> => {
  vi.resetModules()
  const { postgresAdapter } = await import('@payloadcms/db-postgres')
  const { audiencesByRoles, fromRoles } = await import('../src/access')
  const { agents } = await import('../src/agents')
  const { defineConfig } = await import('../src/config')
  const { defaultEditor } = await import('../src/editor')
  const plugin = await import('../src/plugin')
  const contentModule = await import('@pravahaone/payload-content')
  const donation = await import('@pravahaone/payload-donation')
  const location = await import('@pravahaone/payload-location')
  const { messagingPlugin } = await import('@pravahaone/payload-messaging')
  const payment = await import('@pravahaone/payload-payment')
  const { stripeAdapter } = await import('@pravahaone/payload-payment/stripe')
  const profile = await import('@pravahaone/payload-profile')
  const publication = await import('@pravahaone/payload-publication')
  const reservation = await import('@pravahaone/payload-reservation')
  const store = await import('@pravahaone/payload-store')
  const subscription = await import('@pravahaone/payload-subscription')
  const { translatePlugin } = await import('@pravahaone/payload-translate')

  const site = defineConfig({
    access: { agents: { read: ['media'] } },
    site: {
      defaultLocale: 'en',
      locales: [
        { code: 'en', label: 'English' },
        { code: 'es', label: 'Español' },
      ],
      timeZone: 'UTC',
    },
  })
  const disabled = modules || undefined
  const stripe = stripeAdapter({
    secretKey: 'sk_test_fake',
    webhookSecret: 'whsec_fake',
  })
  const { holdersOf } = plugin
  return {
    db: postgresAdapter({
      idType: 'uuidv7',
      pool: { connectionString: 'postgresql://localhost:5432/unused' },
    }),
    editor: defaultEditor({ linkCollections: [] }),
    plugins: [
      ...plugin.pravaha(site, {
        disabled: off || undefined,
        media: { staticDir: 'media' },
      }),
      agents(),
      messagingPlugin({ disabled, site: plugin.mailSite(site) }),
      profile.profilePlugin({
        access: fromRoles(profile.PROFILE_PERMISSIONS),
        avatars: { gravatar: true },
        disabled,
        signup: { requireFirstName: true },
      }),
      payment.paymentPlugin({
        access: fromRoles(payment.PAYMENT_PERMISSIONS),
        disabled,
        payee: location.organizationIdentity,
        processors: [stripe],
      }),
      ...contentModule.content({
        access: {
          ...fromRoles(contentModule.CONTENT_PERMISSIONS),
          ...audiencesByRoles,
        },
        disabled,
        legal: { policy: plugin.policyOf },
        notify: {
          legal: holdersOf(
            contentModule.CONTENT_PERMISSIONS.updateLegalDocuments,
          ),
        },
        reservedPathOwner: plugin.reservedPathOwner,
        site: { identity: plugin.siteIdentityOf },
      }),
      location.locationPlugin({
        access: fromRoles(location.LOCATION_PERMISSIONS),
        disabled,
      }),
      publication.publicationPlugin({
        access: fromRoles(publication.PUBLICATION_PERMISSIONS),
        disabled,
        files: { staticDir: 'publication-files' },
      }),
      subscription.subscriptionPlugin({
        access: fromRoles(subscription.SUBSCRIPTION_PERMISSIONS),
        collections: ['posts', 'events'],
        disabled,
      }),
      donation.donationPlugin({
        access: fromRoles(donation.DONATION_PERMISSIONS),
        disabled,
        notify: {
          failedPayments: holdersOf(
            payment.PAYMENT_PERMISSIONS.reconcilePayments,
          ),
        },
      }),
      reservation.reservationPlugin({
        access: fromRoles(reservation.RESERVATION_PERMISSIONS, {
          byLocation: reservation.RESERVATION_LOCATION_PERMISSIONS,
        }),
        disabled,
        notify: { bookings: () => [], stays: () => [] },
        stays: true,
      }),
      store.storePlugin({
        access: fromRoles(store.STORE_PERMISSIONS),
        disabled,
        notify: { orders: () => [] },
        payAtPickup: true,
      }),
      translatePlugin({
        disabled,
        globals: plugin.PRAVAHA_TRANSLATABLE.core.globals,
        provider: { name: 'tagging', translate: async (texts) => [...texts] },
      }),
      contentModule.searchIndex,
    ],
    secret: 'unused',
    serverURL: 'http://localhost:3000',
    typescript: { declare: false },
  }
}

/** The site as its plugins leave it, in Payload's order, before sanitizing. */
const run = async (off: Off): Promise<Config> => {
  let config = await siteOf(off)
  const sorted = [...(config.plugins ?? [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  )
  for (const plugin of sorted) config = await plugin(config)
  return config
}

/** The site as Payload sanitizes it, with the collections it adds itself. */
const sanitized = async (off: Off): Promise<SanitizedConfig> => {
  const config = await siteOf(off)
  const { buildConfig } = await import('payload')
  return buildConfig(config)
}

/**
 * Every named field with its type, or a select's values, by its path through
 * groups, arrays, rows and tabs.
 */
const namesOf = (fields: readonly Field[], prefix = ''): string[] =>
  fields.flatMap((field): string[] => {
    const name = fieldAffectsData(field) ? `${prefix}${field.name}` : ''
    const inner = name ? `${name}.` : prefix
    const own = !name
      ? ''
      : field.type === 'select' || field.type === 'radio'
        ? `${name}: ${field.options
            .map((option) =>
              typeof option === 'string' ? option : option.value,
            )
            .join('|')}`
        : field.type === 'relationship' || field.type === 'upload'
          ? `${name}: ${field.type} ${String(field.relationTo)}`
          : `${name}: ${field.type}`
    if (field.type === 'tabs') {
      return field.tabs.flatMap((tab) =>
        namesOf(tab.fields, tabHasName(tab) ? `${inner}${tab.name}.` : inner),
      )
    }
    if (fieldHasSubFields(field)) {
      return [...(own ? [own] : []), ...namesOf(field.fields, inner)]
    }
    return own ? [own] : []
  })

/** The schema a config gives the database: slugs, fields, locales, tasks. */
const schemaOf = (config: SanitizedConfig) => ({
  collections: config.collections.map(
    ({ fields, slug }): [string, string[]] => [slug, namesOf(fields)],
  ),
  globals: config.globals.map(({ fields, slug }): [string, string[]] => [
    slug,
    namesOf(fields),
  ]),
  localization:
    config.localization && config.localization.localeCodes.join(','),
  tasks: (config.jobs.tasks ?? []).map(({ slug }) => slug),
})

const collectionOf = (config: Config, slug: string) =>
  config.collections!.find((collection) => collection.slug === slug)!

/** The endpoints the plugins mount, the root's and each collection's. */
const endpointsOf = (config: Config): string[] => [
  ...(config.endpoints || []).map(({ method, path }) => `${method} ${path}`),
  ...(config.collections ?? []).flatMap(({ endpoints, slug }) =>
    (endpoints || []).map(({ method, path }) => `${slug} ${method} ${path}`),
  ),
]

/** The domains of the boot report, by name. */
const reportOf = async (config: Config) => {
  const { pravahaRegistry } = await import('../src/plugin/registry')
  return new Map(
    pravahaRegistry(config)
      .describers.map((describe) => describe({}) as ConfigDomain)
      .map((domain) => [domain.domain, domain]),
  )
}

/** A Payload that reads options from the config alone, as a policy reader does. */
const payloadOf = (config: Config) => ({ config }) as unknown as Payload

let enabled: Config
let modulesOff: Config
let platformOff: Config

beforeAll(async () => {
  enabled = await run({})
  modulesOff = await run({ modules: true })
  platformOff = await run({ pravaha: true })
}, 120_000)

describe('pravaha() with each module disabled', () => {
  it('keeps the schema and the task column', async () => {
    const before = await sanitized({})
    const after = await sanitized({ modules: true })
    expect(schemaOf(after)).toEqual(schemaOf(before))
  })

  // The site keeps its route folders, so an editor's page there would be
  // shadowed: a disabled module's paths stay reserved.
  it('keeps the paths reserved and adds no account entry', async () => {
    const { accountNavOf, reservedPathsOf } = await import('../src/plugin')
    const owners = (config: Config) =>
      [...new Set(reservedPathsOf(config).map(([, owner]) => owner))].sort()
    expect(owners(enabled)).toEqual([
      'content',
      'donation',
      'location',
      'profile',
      'publication',
      'reservation',
      'store',
      'subscription',
    ])
    expect(reservedPathsOf(modulesOff)).toEqual(reservedPathsOf(enabled))
    expect(accountNavOf(enabled, 'account').length).toBeGreaterThan(0)
    expect(accountNavOf(modulesOff, 'account')).toEqual([])
    expect(accountNavOf(modulesOff, 'avatar')).toEqual([])
  })

  // A legal document tags what it covers with these names, so each stays.
  it('keeps every policy name, and says none of the modules runs', async () => {
    const { policyOf } = await import('../src/plugin')
    const names = (config: Config) => ({
      features: [...policyOf(config).features.keys()].sort(),
      values: [...policyOf(config).values.keys()].sort(),
    })
    expect(names(modulesOff)).toEqual(names(enabled))
    const on = (config: Config, name: string) =>
      policyOf(config).features.get(name)!.on(payloadOf(config))
    for (const name of [
      'donations',
      'events',
      'firstNameRequired',
      'gravatar',
      'newsletters',
      'store',
      'stays',
    ]) {
      expect([name, await on(enabled, name)]).toEqual([name, true])
      expect([name, await on(modulesOff, name)]).toEqual([name, false])
    }
    // The cleanups still run, so what they promise stays.
    expect(await on(modulesOff, 'closedAccountsErased')).toBe(
      await on(enabled, 'closedAccountsErased'),
    )
    const value = (config: Config, name: string) =>
      policyOf(config).values.get(name)!.read(payloadOf(config))
    // No feed, which a disabled payment plugin drops, flags a report.
    expect(await value(modulesOff, 'unfoundZelleBusinessDays')).toBeNull()
    for (const name of ['abandonedCheckoutDays', 'hostedGuestContactDays']) {
      expect(await value(modulesOff, name)).toBe(await value(enabled, name))
    }
    for (const name of ['selfServiceHours', 'sessionDays', 'minimumAge']) {
      expect(await value(enabled, name)).not.toBeNull()
      expect([name, await value(modulesOff, name)]).toEqual([name, null])
    }
  })

  it('reports no reservation, wallet or sign-in as working', async () => {
    const before = await reportOf(enabled)
    const after = await reportOf(modulesOff)
    for (const domain of ['reservation', 'apple wallet', 'auth', 'sign-in']) {
      expect(before.has(domain)).toBe(true)
      expect([domain, after.has(domain)]).toEqual([domain, false])
    }
    // Kept: the encrypted fields are still read, the webhook still mounted.
    expect(after.has('field encryption')).toBe(true)
    expect(after.has('newsletter')).toBe(true)
    const entry = (
      report: Map<string, ConfigDomain>,
      domain: string,
      name: string,
    ) => report.get(domain)!.entries.find((found) => found.name === name)
    expect(entry(before, 'translation', 'provider')?.value).toBe('tagging')
    expect(entry(after, 'translation', 'provider')?.value).toMatch(/disabled/)
    expect(entry(after, 'email', 'from name')?.value).toMatch(/disabled/)
    expect(entry(after, 'email', 'mail from a write')?.value).toMatch(
      /disabled/,
    )
  })

  it("queues no event's reminder, and its task does nothing", async () => {
    const hooks = (config: Config) =>
      (collectionOf(config, 'events').hooks?.afterChange ?? []).map(
        ({ name }) => name,
      )
    expect(hooks(enabled)).toContain('queueReminder')
    expect(hooks(modulesOff)).not.toContain('queueReminder')
    const task = modulesOff.jobs!.tasks!.find(
      ({ slug }) => slug === 'remindEventSubscribers',
    ) as TaskConfig
    const handler = task.handler as (args: unknown) => unknown
    await expect(
      Promise.resolve(
        handler({
          input: { id: '1' },
          req: new Proxy({}, { get: () => expect.unreachable() }),
        }),
      ),
    ).resolves.toEqual({ output: { result: 'skipped' } })
  })

  it('mounts no agent endpoint while the account plugin is disabled', () => {
    const oauth = (config: Config) => {
      const mcp = config.plugins!.find(
        ({ slug }) => slug === '@payloadcms/plugin-mcp',
      ) as unknown as { sanitizedOptions: { oauth?: object } }
      return mcp.sanitizedOptions.oauth
    }
    expect(oauth(enabled)).toHaveProperty('authenticate')
    // Nobody signs in, so nobody could allow an agent.
    expect(endpointsOf(enabled)).toContain('post /mcp')
    expect(endpointsOf(modulesOff).filter((path) => /mcp/.test(path))).toEqual(
      [],
    )
  })
})

describe('pravaha({ disabled: true })', () => {
  it('keeps the schema: collections, globals, fields, tasks and locales', async () => {
    const before = await sanitized({})
    const after = await sanitized({ pravaha: true })
    expect(schemaOf(after)).toEqual(schemaOf(before))
  })

  it('disables every module it composes with', () => {
    for (const slug of MODULES) {
      const found = platformOff.plugins?.find(
        (candidate) => candidate.slug === slug,
      )
      expect([slug, found?.options?.disabled]).toEqual([slug, true])
    }
  })

  it('adds no endpoint, start-up step, command or panel view', () => {
    // The enabled build has each, so the disabled one is a real contrast.
    expect(endpointsOf(enabled)).toEqual(
      expect.arrayContaining(['post /mcp', 'post /alt-text/generate']),
    )
    expect(enabled.onInit).toBeTypeOf('function')
    expect(Object.keys(enabled.cli ? enabled.cli.commands! : {})).toContain(
      'access:check',
    )
    expect(enabled.admin?.components?.views?.roles).toBeDefined()

    // The subscription plugin keeps what records consent: the unsubscribe
    // endpoints and the provider's delivery events.
    expect(
      endpointsOf(platformOff).filter(
        (path) => !/unsubscribe|webhooks\/resend/.test(path),
      ),
    ).toEqual([])
    expect(platformOff.onInit).toBeUndefined()
    expect(
      Object.keys(platformOff.cli ? platformOff.cli.commands! : {}),
    ).not.toContain('access:check')
    expect(platformOff.admin?.components?.views?.roles).toBeUndefined()
    const panel = (config: Config) =>
      JSON.stringify([
        config.admin?.components,
        config.admin?.dashboard,
        config.collections?.map(({ admin }) => admin?.components),
      ])
    const added =
      /RolesNavLink|AdminNudges|pravaha-roles|alt-text-health|BulkGenerate/
    expect(panel(enabled)).toMatch(added)
    expect(panel(platformOff)).not.toMatch(added)
  })

  it('keeps the paths reserved, adds no entry and says no module runs', async () => {
    const { accountNavOf, policyOf, reservedPathsOf } =
      await import('../src/plugin')
    expect(reservedPathsOf(platformOff)).toEqual(reservedPathsOf(enabled))
    expect(accountNavOf(platformOff, 'account')).toEqual([])
    expect([...policyOf(platformOff).features.keys()].sort()).toEqual(
      [...policyOf(enabled).features.keys()].sort(),
    )
    expect(
      await policyOf(platformOff)
        .features.get('donations')!
        .on(payloadOf(platformOff)),
    ).toBe(false)
  })

  // Every hook left guards or tidies data that stays, the grants' end on
  // closure and their record among them; none mails or answers a request.
  it('leaves on users only the hooks that keep its data whole', () => {
    const users = collectionOf(platformOff, 'users').hooks ?? {}
    expect(
      Object.entries(users).flatMap(([kind, hooks]) =>
        (hooks as { name: string }[]).map(({ name }) => `${kind} ${name}`),
      ),
    ).toEqual([
      'afterChange ',
      'afterChange enforceMinorRestriction',
      'afterChange mirrorRelationshipInverse',
      'afterChange journalRestore',
      'afterChange journalTermsAcceptance',
      'afterChange deleteCustomerOfErased',
      'afterChange journalGrants',
      'beforeValidate prepareCreatedAccount',
      'beforeValidate validateBirthdate',
      'beforeValidate guardStaffHonorific',
      'beforeValidate guardPhoneRows',
      'beforeValidate guardTwoFactorChannel',
      'beforeValidate keepAName',
      'beforeChange guardRestore',
      'beforeChange composeName',
      'beforeChange mirrorPrimaryEmail',
      'beforeChange mirrorPrimaryPhone',
      'beforeChange lockRelatedRows',
      'beforeChange erasePayerRecords',
      'beforeChange clearLinksOnErasure',
      'beforeChange suppressOnLifecycle',
      'beforeChange endGrantsOnClosure',
      'beforeDelete keepDocuments',
      'beforeDelete deleteAuthRecords',
      'beforeDelete deleteMemberReports',
      'beforeDelete deletePayerRecordsWithMember',
      'afterDelete deleteCustomerWithMember',
    ])
  })

  it("adds no command but the fields' own", () => {
    // `payloadFields()` adds it for the encrypted fields, which stay.
    expect(Object.keys((platformOff.cli || {}).commands ?? {})).toEqual([
      'fields:reencrypt',
    ])
  })

  it('writes no alt text with a vision model', async () => {
    const { policyOf } = await import('../src/plugin')
    process.env.ALT_TEXT_PROVIDER = 'anthropic'
    process.env.ALT_TEXT_API_KEY = 'unused'
    try {
      const on = (config: Config) =>
        policyOf(config).features.get('altText')!.on(payloadOf(config))
      expect(await on(enabled)).toBe(true)
      expect(await on(platformOff)).toBe(false)
    } finally {
      delete process.env.ALT_TEXT_PROVIDER
      delete process.env.ALT_TEXT_API_KEY
    }
  })
})

describe('pravaha() and the CLI', () => {
  it("leaves Payload's CLI off where the site turned it off", async () => {
    vi.resetModules()
    const { postgresAdapter } = await import('@payloadcms/db-postgres')
    const { buildConfig } = await import('payload')
    const { defaultEditor } = await import('../src/editor')
    const { pravaha } = await import('../src/plugin')
    const site = (await import('../dev/pravaha.config')).default
    const config = await buildConfig({
      cli: false,
      db: postgresAdapter({
        pool: { connectionString: 'postgresql://localhost:5432/unused' },
      }),
      editor: defaultEditor({ linkCollections: [] }),
      plugins: [...pravaha(site, { media: { staticDir: 'media' } })],
      secret: 'unused',
    })
    expect(config.cli).toBe(false)
  })
})
