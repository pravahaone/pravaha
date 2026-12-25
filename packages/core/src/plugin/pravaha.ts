import { definePlugin, type Plugin, type PluginsMap } from 'payload'
import { deepMergeSimple } from 'payload/shared'

import { MESSAGING_PLUGIN_SLUG } from '@pravahaone/payload-messaging'
import { TRANSLATE_PLUGIN_SLUG } from '@pravahaone/payload-translate'
import { PLUGIN_ORDER } from '@pravahaone/shared/payload'

import {
  CORE_CAPABILITIES,
  CORE_ROLES,
  MEDIA_MANAGE_CAPABILITY,
  MEDIA_UPLOAD_CAPABILITY,
  getUndeclaredGrants,
} from '../access'
import { getMountedEndpoints } from '../access/endpoint-audit'
import {
  accessCheck,
  configShow,
  describeRoles,
  grantRole,
  listUsers,
  localesCheck,
  migrateBaseline,
  migrateCheck,
  migrateRegenerate,
  revokeRole,
  routesCheck,
  typesCheck,
} from '../cli/commands'
import type { PravahaConfig } from '../config'
import {
  isAddressLookupEnabled,
  getAltTextSettings,
  describeAddressLookup,
  describeAccess,
  describeAltText,
  describeConfig,
  describePlatform,
  describeStorage,
  shouldEnforceTwoFactor,
  logEffectiveConfig,
} from '../env'
import { createSiteIdentityGlobal } from '../globals/globals'
import { canRunJobs } from '../jobs/jobs'
import {
  createMediaCollection,
  MEDIA_IMAGE_SETTINGS,
  createMediaFoldersCollection,
} from '../media'
import { withAltText, withAltTextFields } from '../media/alt-text'
import { withPravahaImages } from '../media/images'
import {
  MEDIA_FOLDERS_SLUG,
  MEDIA_SLUG,
  SITE_IDENTITY_SLUG,
  USERS_SLUG,
} from '../slugs'
import { withPravahaStorage, type PravahaStorage } from '../storage/storage'
import { translations } from '../translations'
import { createTranslatedLabel } from '../translations/labels'
import {
  bootstrapAdmins,
  createFallbackUsersCollection,
  reportTwoFactor,
  extendUsersCollection,
} from '../users/users'
import { registerCapabilities, registerRoles } from './access'
import { finalizeContent, registerContent } from './adapters/content'
import { finalizeDonation, registerDonation } from './adapters/donation'
import { finalizeEventMail, registerEventMail } from './adapters/event-mail'
import { finalizeLocation, registerLocation } from './adapters/location'
import { registerMessaging } from './adapters/messaging'
import { finalizePayment, registerPayment } from './adapters/payment'
import { finalizeProfile, registerProfile } from './adapters/profile'
import {
  finalizePublication,
  registerPublication,
} from './adapters/publication'
import {
  finalizeReservation,
  registerReservation,
} from './adapters/reservation'
import { finalizeStore, registerStore } from './adapters/store'
import {
  finalizeSubscription,
  registerSubscription,
} from './adapters/subscription'
import { registerTranslate } from './adapters/translate'
import { registerDescribedTypes } from './add-translated-descriptions'
import { restrictAgentWrites, addUpdatedViaField } from './agents'
import { withPravahaDashboard } from './dashboard'
import {
  installDefaultAccess,
  registerDefaultAccess,
  reportDefaultAccess,
  surveyAccess,
} from './default-access'
import { registerPolicy } from './policy'
import {
  createRegistry,
  requirePravahaRegistry,
  registerUploads,
} from './registry'
import { reservePaths } from './routes'
import { applyUsersFieldAccess } from './users'

/** The slug `pravaha()` registers under; a plugin finds it in `plugins`. */
export const PRAVAHA_PLUGIN_SLUG = '@pravahaone/core'

/** The slug of the plugin `pravaha()` closes with, after every other. */
const PRAVAHA_CLOSE_PLUGIN_SLUG = '@pravahaone/core/close'
/** The profile plugin's slug, found among the plugins rather than imported. */
const PROFILE_PLUGIN_SLUG = '@pravahaone/payload-profile'
/** The payment plugin's slug, found among the plugins rather than imported. */
const PAYMENT_PLUGIN_SLUG = '@pravahaone/payload-payment'
/**
 * The subscription plugin's slug, found among the plugins rather than imported.
 */
const SUBSCRIPTION_PLUGIN_SLUG = '@pravahaone/payload-subscription'
/** The content plugin's slug, found among the plugins rather than imported. */
const CONTENT_PLUGIN_SLUG = '@pravahaone/payload-content'
/** The location plugin's slug, found among the plugins rather than imported. */
const LOCATION_PLUGIN_SLUG = '@pravahaone/payload-location'
/**
 * The publication plugin's slug, found among the plugins rather than imported.
 */
const PUBLICATION_PLUGIN_SLUG = '@pravahaone/payload-publication'
/** The donation plugin's slug, found among the plugins rather than imported. */
const DONATION_PLUGIN_SLUG = '@pravahaone/payload-donation'
/**
 * The reservation plugin's slug, found among the plugins rather than imported.
 */
const RESERVATION_PLUGIN_SLUG = '@pravahaone/payload-reservation'
/** The store plugin's slug, found among the plugins rather than imported. */
const STORE_PLUGIN_SLUG = '@pravahaone/payload-store'

/** The modules a disabled `pravaha()` disables in turn. */
const MODULE_PLUGIN_SLUGS = [
  CONTENT_PLUGIN_SLUG,
  DONATION_PLUGIN_SLUG,
  LOCATION_PLUGIN_SLUG,
  MESSAGING_PLUGIN_SLUG,
  PAYMENT_PLUGIN_SLUG,
  PROFILE_PLUGIN_SLUG,
  PUBLICATION_PLUGIN_SLUG,
  RESERVATION_PLUGIN_SLUG,
  STORE_PLUGIN_SLUG,
  SUBSCRIPTION_PLUGIN_SLUG,
  TRANSLATE_PLUGIN_SLUG,
] as const

/**
 * Returns whether the plugin under `slug` is installed with `disabled: true`.
 */
const disabledIn = (plugins: PluginsMap, slug: string): boolean =>
  (plugins[slug]?.options as undefined | { disabled?: boolean })?.disabled ===
  true

/** The options of `pravaha()` that cannot be in `pravaha.config.ts`. */
export type PravahaPluginOptions = {
  /**
   * Whether the platform adds only what shapes the database: its
   * collections, global and fields, so the schema stays the same. It mounts
   * no endpoint, command, start-up step or admin view of its own, and
   * passes `disabled: true` to every module, each keeping what its own
   * option keeps. Access rules stay, so a disabled site is never more open.
   * @default false
   */
  disabled?: boolean
  media: {
    /**
     * Where uploads are kept when no storage adapter takes them, such as
     * `public/media`.
     */
    staticDir: string
  }
  /**
   * The site's storage adapters over every module's uploads; without them,
   * uploads are kept on disk.
   */
  storage?: PravahaStorage
}

/**
 * What `pravaha()` was given, carried on the plugin for every other plugin to
 * read from Payload's `plugins` map as `plugins['@pravahaone/core'].options`.
 */
export type PravahaPluginArgs = PravahaPluginOptions & {
  /** The site's validated `pravaha.config.ts`. */
  config: PravahaConfig
}

declare module 'payload' {
  interface RegisteredPlugins {
    [PRAVAHA_PLUGIN_SLUG]: PravahaPluginArgs
  }
}

const pravahaPlugin = definePlugin<PravahaPluginArgs>({
  slug: PRAVAHA_PLUGIN_SLUG,
  order: PLUGIN_ORDER.platform,
  plugin: ({
    config: payloadConfig,
    options: { config, disabled = false, ...options },
    plugins,
  }) => {
    // Each module then keeps its schema and drops its behavior, as this
    // plugin does; Payload reads a plugin's options when it runs.
    if (disabled) {
      for (const slug of MODULE_PLUGIN_SLUGS) {
        const installed = plugins[slug]
        if (installed) {
          installed.options = { ...installed.options, disabled: true }
        }
      }
    }
    const off = (slug: string) => disabledIn(plugins, slug)
    const { locales, defaultLocale } = config.site
    const registry = createRegistry(payloadConfig, config)
    registry.describers.push(
      describePlatform,
      describeAccess({
        agents: config.access.agents,
        configured: config.access.enforceTwoFactor,
        denyByDefault: config.access.denyByDefault,
        // The endpoint is mounted by `agents()`; the closing plugin lists it.
        mounted: () => registry.endpoints.includes('root POST /mcp'),
      }),
      describeStorage,
      describeAltText,
      describeAddressLookup,
    )
    if (plugins[PROFILE_PLUGIN_SLUG]) {
      registerProfile(payloadConfig, off(PROFILE_PLUGIN_SLUG))
    }
    if (plugins[SUBSCRIPTION_PLUGIN_SLUG]) {
      registerSubscription(
        payloadConfig,
        plugins,
        off(SUBSCRIPTION_PLUGIN_SLUG),
      )
    }
    reservePaths(payloadConfig, 'site', config.site.reservedPaths)
    // The generated types keep the JSDoc of every translated description.
    registerDescribedTypes(payloadConfig)
    // On in production and off elsewhere, unless the config or, over it, the
    // environment says (`shouldEnforceTwoFactor` in `@pravahaone/core/env`).
    registry.access.enforceTwoFactor = shouldEnforceTwoFactor(
      config.access.enforceTwoFactor,
    )
    registerCapabilities(payloadConfig, 'core', CORE_CAPABILITIES)
    registerRoles(payloadConfig, 'core', CORE_ROLES)
    // What a legal document covers and states from the platform's own settings.
    registerPolicy(payloadConfig, {
      features: {
        // The page that offers it loads Google Maps, which sets cookies.
        addressLookup: {
          coveredBy: ['privacy', 'cookies'],
          label: createTranslatedLabel('core:policy.addressLookup'),
          on: isAddressLookupEnabled,
        },
        // A disabled platform hands images to no vision model.
        altText: {
          label: createTranslatedLabel('core:policy.altText'),
          on: () => !disabled && getAltTextSettings().provider !== 'none',
        },
      },
      // The address the legal documents state, where the site names one.
      values: config.site.contactEmail
        ? {
            contactEmail: {
              label: createTranslatedLabel('core:policy.contactEmail'),
              read: () => config.site.contactEmail ?? null,
            },
          }
        : {},
    })
    if (plugins[PAYMENT_PLUGIN_SLUG]) registerPayment(payloadConfig)
    if (plugins[CONTENT_PLUGIN_SLUG]) {
      registerContent(payloadConfig, off(CONTENT_PLUGIN_SLUG))
    }
    if (plugins[LOCATION_PLUGIN_SLUG]) {
      registerLocation(payloadConfig, plugins[LOCATION_PLUGIN_SLUG])
    }
    if (plugins[PUBLICATION_PLUGIN_SLUG]) registerPublication(payloadConfig)
    if (plugins[DONATION_PLUGIN_SLUG]) {
      registerDonation(payloadConfig, off(DONATION_PLUGIN_SLUG))
    }
    if (plugins[RESERVATION_PLUGIN_SLUG]) {
      registerReservation(payloadConfig, plugins, off(RESERVATION_PLUGIN_SLUG))
    }
    if (plugins[RESERVATION_PLUGIN_SLUG] && plugins[SUBSCRIPTION_PLUGIN_SLUG]) {
      registerEventMail(plugins)
    }
    if (plugins[STORE_PLUGIN_SLUG]) {
      registerStore(payloadConfig, plugins, off(STORE_PLUGIN_SLUG))
    }

    payloadConfig.collections = [
      ...(payloadConfig.collections ?? []),
      createMediaCollection({ staticDir: options.media.staticDir }),
      createMediaFoldersCollection(),
      // The account model is the profile module's, which makes `users`;
      // without it, a minimal one ahead of every module that extends it.
      ...(plugins[PROFILE_PLUGIN_SLUG]
        ? []
        : [createFallbackUsersCollection()]),
    ]

    payloadConfig.globals = [
      ...(payloadConfig.globals ?? []),
      createSiteIdentityGlobal(),
    ]

    // The site's media is public; modules register their own collections,
    // and the closing plugin builds the storage adapters over all of them.
    registerUploads(payloadConfig, {
      altText: [MEDIA_SLUG],
      altTextBy: [MEDIA_UPLOAD_CAPABILITY, MEDIA_MANAGE_CAPABILITY],
      images: { [MEDIA_SLUG]: MEDIA_IMAGE_SETTINGS },
      public: [MEDIA_SLUG],
    })

    // Access is denied unless declared. Core's own:
    // media is the site's, read by everyone; its folders are the panel's;
    // an account is its holder's.
    installDefaultAccess(payloadConfig, registry)
    registerDefaultAccess(payloadConfig, 'core', {
      collections: {
        [MEDIA_SLUG]: 'public-read',
        [MEDIA_FOLDERS_SLUG]: 'staff',
        [USERS_SLUG]: 'account-owned',
        'payload-preferences': 'account-owned',
      },
      globals: { [SITE_IDENTITY_SLUG]: 'public-read' },
    })
    // Payload's own collections take no access from a config and would allow
    // any signed-in user, so they are refused whatever `access.denyByDefault`
    // says: edit locks are for a holder of a `core` capability such as
    // `core.panel`, the rest for the superuser alone. Payload itself reads and
    // writes them past access.
    registerDefaultAccess(payloadConfig, 'core', {
      collections: {
        'payload-locked-documents': { always: true, kind: 'staff' },
      },
    })
    registerDefaultAccess(payloadConfig, 'system', {
      collections: {
        'payload-jobs': { always: true, kind: 'staff' },
        'payload-kv': { always: true, kind: 'staff' },
        'payload-migrations': { always: true, kind: 'staff' },
        // Closed by Payload to everyone; its upload endpoints write past it.
        'payload-upload-sessions': { always: true, kind: 'staff' },
      },
      globals: { 'payload-jobs-stats': { always: true, kind: 'staff' } },
    })
    // The panel's components read through the same query client the
    // site's sections do.
    const components = {
      ...payloadConfig.admin?.components,
      providers: [
        ...(payloadConfig.admin?.components?.providers ?? []),
        '@pravahaone/core/client#QueryProvider',
      ],
    }
    payloadConfig.admin = {
      ...payloadConfig.admin,
      components: disabled
        ? components
        : {
            ...components,
            // The panel's onboarding, made from the roles of whoever signed
            // in, and a link to the view that says what every role may do.
            // Neither offers an act that writes.
            afterNavLinks: [
              ...(payloadConfig.admin?.components?.afterNavLinks ?? []),
              '@pravahaone/core/rsc#RolesNavLink',
            ],
            views: {
              ...payloadConfig.admin?.components?.views,
              roles: {
                Component: '@pravahaone/core/rsc#RolesView',
                meta: { title: 'Roles' },
                path: '/roles',
              },
            },
          },
      // The site's zone is Payload's default for its zoned fields, and
      // is offered among them where the default list lacks it. It is the
      // one site zone: the pages read it from the config, the server from
      // here, so a site's own default must name the same.
      timezones: {
        ...payloadConfig.admin?.timezones,
        defaultTimezone: oneSiteZone(
          payloadConfig.admin?.timezones?.defaultTimezone,
          config.site.timezone,
        ),
        supportedTimezones:
          payloadConfig.admin?.timezones?.supportedTimezones ??
          (({ defaultTimezones }) =>
            defaultTimezones.some(({ value }) => value === config.site.timezone)
              ? defaultTimezones
              : [
                  ...defaultTimezones,
                  { label: config.site.timezone, value: config.site.timezone },
                ]),
      },
      user: payloadConfig.admin?.user ?? USERS_SLUG,
      // The site's country, which the modules read with the page's or the
      // message's language to write dates and amounts (`getSiteCountry`).
      ...(config.site.country
        ? {
            custom: {
              ...payloadConfig.admin?.custom,
              country: config.site.country,
            },
          }
        : {}),
    }

    payloadConfig.localization ??= {
      locales: locales.map(({ code, label, rtl }) => ({
        code,
        label,
        ...(rtl ? { rtl } : {}),
      })),
      defaultLocale,
      fallback: true,
    }

    // Payload's plugins merge their strings this way: each language the
    // site enabled (none yet means `en`), English where one has none, the
    // site's own values winning.
    payloadConfig.i18n = {
      ...payloadConfig.i18n,
      translations: deepMergeSimple(
        Object.fromEntries(
          Object.keys(
            payloadConfig.i18n?.supportedLanguages ?? { en: true },
          ).map((language) => [
            language,
            (
              translations[language as keyof typeof translations] ??
              translations.en
            ).translations,
          ]),
        ),
        payloadConfig.i18n?.translations ?? {},
      ),
    }

    // Payload's saved instructions for AI agents add a collection and a menu
    // item to every collection; nothing in a site reads them unless it
    // runs an agent against its schema, and such a site turns them on.
    payloadConfig.llmInstructions ??= false

    payloadConfig.jobs = {
      ...payloadConfig.jobs,
      access: { run: canRunJobs, ...payloadConfig.jobs?.access },
    }

    // The commands and the start-up steps act, so a disabled platform stops
    // here, as Payload's plugin template does once the schema is in place.
    if (disabled) return payloadConfig

    // `cli: false` turns Payload's CLI off, which the commands must not undo.
    if (payloadConfig.cli !== false) {
      payloadConfig.cli = {
        ...payloadConfig.cli,
        commands: {
          'access:check': accessCheck,
          'config:show': configShow,
          'locales:check': localesCheck,
          'migrate:baseline': migrateBaseline,
          'migrate:check': migrateCheck,
          'migrate:regenerate': migrateRegenerate,
          'roles:describe': describeRoles,
          'routes:check': routesCheck,
          'types:check': typesCheck,
          'users:grant-role': grantRole,
          'users:list': listUsers,
          'users:revoke-role': revokeRole,
          ...payloadConfig.cli?.commands,
        },
      }
    }

    // The report goes first so the configuration is in the log before
    // anything that depends on it can fail.
    const onInit = payloadConfig.onInit
    payloadConfig.onInit = async (payload) => {
      logEffectiveConfig(payload.logger, describeConfig(registry.describers))
      // By slug as the config names it, whatever slugs a site generates.
      const collections: Partial<
        Record<string, { config: { versions?: unknown } }>
      > = payload.collections
      // Every plugin has run: what the roles grant and what the site
      // switches must name something a module declared. A misspelled key
      // would otherwise grant nothing, silently.
      const findings = [
        ...getUndeclaredGrants(registry.access),
        ...Object.keys(config.access.roles)
          .filter((key) => !registry.access.roles.has(key))
          .map(
            (key) =>
              `pravaha.config.ts access.roles names "${key}", which no module declares`,
          ),
        ...Object.values(config.access.agents)
          .flat()
          .filter((slug) => !collections[slug])
          .map(
            (slug) =>
              `pravaha.config.ts access.agents names "${slug}", which is no collection`,
          ),
      ]
      if (findings.length > 0) {
        throw new Error(`Roles and capabilities:\n  ${findings.join('\n  ')}`)
      }
      const live = config.access.agents.write.filter(
        (slug) =>
          !(collections[slug]!.config.versions as { drafts?: unknown })?.drafts,
      )
      if (live.length > 0) {
        payload.logger.warn(
          `agents: ${live.join(', ')} keep no drafts, so an agent's save there is live at once`,
        )
      }
      reportDefaultAccess(payload, registry)
      await bootstrapAdmins(payload)
      await reportTwoFactor(payload)
      await onInit?.(payload)
    }

    return payloadConfig
  },
})

/**
 * Returns the site's zone, as `pravaha.config.ts` names it; throws where
 * Payload's default zone is set to another, since the server and the pages
 * would then keep two clocks.
 */
const oneSiteZone = (
  payloadDefault: string | undefined,
  siteZone: string,
): string => {
  if (payloadDefault !== undefined && payloadDefault !== siteZone) {
    throw new Error(
      `pravaha(): admin.timezones.defaultTimezone is "${payloadDefault}" but site.timezone is "${siteZone}". Set the site's zone in pravaha.config.ts only.`,
    )
  }
  return siteZone
}

/**
 * The plugin `pravaha()` closes with, which runs once every plugin has,
 * whatever order they were listed in. It adds the Sharp transformer over
 * every image collection a module registered, the storage adapters over
 * every upload collection, the alt-text plugin over the collections that
 * exist (its fields alone where `pravaha()` is disabled), and the steps
 * modules asked for (`registerAfterPlugins`). Then it adds the platform's
 * part of the users collection (`extendUsersCollection`, its `/users/me`
 * answer only where `pravaha()` is enabled), the people fields' rules, the
 * check on what an agent saves and deletes with the record of which API
 * saved, and the survey of each collection's own access as the last plugin
 * left it, with the endpoints mounted by then.
 */
const pravahaClosePlugin = definePlugin({
  slug: PRAVAHA_CLOSE_PLUGIN_SLUG,
  order: PLUGIN_ORDER.closing,
  plugin: ({ config: initial, plugins }) => {
    const registry = requirePravahaRegistry(initial)
    const disabled = plugins[PRAVAHA_PLUGIN_SLUG]?.options.disabled === true
    const off = (slug: string) => disabledIn(plugins, slug)
    // Translate's feature before messaging's, the order the policy lists them
    // in.
    if (plugins[TRANSLATE_PLUGIN_SLUG]) {
      registerTranslate(initial, off(TRANSLATE_PLUGIN_SLUG))
    }
    if (plugins[MESSAGING_PLUGIN_SLUG]) {
      // The subscription module is what sends mailings, unless it is off.
      const mailings =
        Boolean(plugins[SUBSCRIPTION_PLUGIN_SLUG]) &&
        !off(SUBSCRIPTION_PLUGIN_SLUG)
      registerMessaging(initial, { mailings })
    }
    // The modules' uploads before the storage is built over them, and content's
    // feature tags once translate and messaging have declared theirs.
    if (plugins[CONTENT_PLUGIN_SLUG]) finalizeContent(initial)
    if (plugins[LOCATION_PLUGIN_SLUG]) finalizeLocation(initial)
    if (plugins[PUBLICATION_PLUGIN_SLUG]) finalizePublication(initial)
    let config = withPravahaImages(initial, registry.uploads)
    config = withPravahaStorage(
      config,
      registry.uploads,
      plugins[PRAVAHA_PLUGIN_SLUG]?.options.storage,
    )
    if (disabled) config = withAltTextFields(config, registry.uploads)
    else {
      config = withAltText(config, registry.uploads)
      config = withPravahaDashboard(config, registry.uploads.altText.size > 0)
    }
    for (const step of registry.afterPlugins) step(config, registry)
    if (plugins[PROFILE_PLUGIN_SLUG]) finalizeProfile(config)
    if (plugins[SUBSCRIPTION_PLUGIN_SLUG]) {
      finalizeSubscription(config, off(SUBSCRIPTION_PLUGIN_SLUG))
    }
    if (plugins[DONATION_PLUGIN_SLUG]) {
      finalizeDonation(config, off(DONATION_PLUGIN_SLUG))
    }
    if (plugins[RESERVATION_PLUGIN_SLUG]) {
      finalizeReservation(config, off(RESERVATION_PLUGIN_SLUG))
    }
    if (plugins[RESERVATION_PLUGIN_SLUG] && plugins[SUBSCRIPTION_PLUGIN_SLUG]) {
      finalizeEventMail(
        config,
        off(RESERVATION_PLUGIN_SLUG) || off(SUBSCRIPTION_PLUGIN_SLUG),
      )
    }
    if (plugins[STORE_PLUGIN_SLUG])
      finalizeStore(config, off(STORE_PLUGIN_SLUG))
    if (plugins[PAYMENT_PLUGIN_SLUG]) finalizePayment(config)
    extendUsersCollection(config, disabled)
    applyUsersFieldAccess(config)
    restrictAgentWrites(config, registry.config.access.agents)
    addUpdatedViaField(config, registry.config.access.agents)
    surveyAccess(config, registry)
    registry.endpoints = getMountedEndpoints(config)
    return config
  },
})

/**
 * Returns the two plugins that compose the site, spread into `plugins`. The
 * first installs what every site has (the media library, the site identity
 * global, content localization from `site`, the site's reserved paths, the
 * job queue's access rule, the CLI commands, the boot report and the admin
 * bootstrap) and runs before every module, which extends what it installs;
 * the second runs after them all.
 *
 * @example
 * ```ts
 * plugins: [
 *   ...pravaha(config, {
 *     media: { staticDir: path.resolve(dirname, '../public/media') },
 *     storage,
 *   }),
 * ]
 * ```
 */
export const pravaha = (
  config: PravahaConfig,
  options: PravahaPluginOptions,
): Plugin[] => [pravahaPlugin({ config, ...options }), pravahaClosePlugin()]
