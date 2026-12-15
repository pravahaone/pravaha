import type { SharpCollectionConfig } from '@payloadcms/transformer-sharp'
import type { Access, Config, Payload, SanitizedConfig } from 'payload'

import { getPayloadConfig } from '@pravahaone/shared/payload'

import {
  createAccessRegistry,
  type AccessRegistry,
} from '../access/capabilities'
import type { DefaultAccessEntry } from '../access/default-access'
import type { PravahaConfig } from '../config'
import type { ConfigDescriber } from '../env'
import type { AdminNudgeSource } from './nudges'
import type { PolicyRegistrations } from './policy'
import type { AccountNavRegistration, ReservedPath } from './routes'

/**
 * What modules hand to the platform while the config is being assembled,
 * kept on Payload's `config.custom` so any plugin can reach it without
 * importing another module. `pravaha()` creates it, so a module that runs
 * before `pravaha()` gets an ordering error.
 */
export type PravahaRegistry = {
  /** The declared capabilities, roles and people access every check reads. */
  access: AccessRegistry
  /** The site's validated `pravaha.config.ts`. */
  config: PravahaConfig
  /** Contributors to the boot report and `config:show`. */
  describers: ConfigDescriber[]
  /**
   * What modules registered with deny-by-default access, by slug, and
   * what it has refused (or would have) since boot, by line, with a count.
   */
  defaultAccess: {
    collections: Map<string, DefaultAccessEntry>
    globals: Map<string, DefaultAccessEntry>
    /** Each collection's and global's own access before deny-by-default access wraps it, by `<kind>.<slug>.<operation>`. */
    own: Map<string, Access | undefined>
    reported: Map<string, number>
    /** Operations a collection or global left to Payload's default, "any signed-in user". */
    unnamed: string[]
  }
  /** Site paths modules mount as routes, by the module that holds each. */
  reservedPaths: Map<ReservedPath, string>
  /** Entries modules add to the signed-in user's navigation. */
  accountNav: AccountNavRegistration[]
  /** Steps that run once every plugin has, to read what later modules registered. */
  afterPlugins: ((config: Config, registry: PravahaRegistry) => void)[]
  /** Every endpoint the config mounts, as `root GET /path` or `collections.<slug> POST /path`. */
  endpoints: string[]
  /** Upload collections by who may fetch their files, for the storage adapters. */
  uploads: UploadRegistrations
  /** The values a legal document may promise and the features it may cover, by name. */
  policy: PolicyRegistrations
  /** What the dashboard asks of staff, by the module that asks it, in registration order. */
  nudges: Map<string, AdminNudgeSource>
}

/**
 * Upload collections the site serves to everyone and those only their owner
 * may fetch, from which `pravaha()`'s closing plugin builds storage adapters.
 */
export type UploadRegistrations = {
  public: Set<string>
  private: Set<string>
  /** Collections whose images carry alt text in every locale, through the alt-text plugin. */
  altText: Set<string>
  /** Capabilities whose holder may ask the vision model for alt text, on the images they may read. */
  altTextBy: Set<string>
  /** What Payload's Sharp transformer makes of each collection's uploaded images: its limits and variants. */
  images: Map<string, SharpCollectionConfig>
}

/** The registry `pravaha()` put on the config; throws where `pravaha()` has not run. */
export const requirePravahaRegistry = (
  config: Config | SanitizedConfig,
): PravahaRegistry => {
  const registry = config.custom?.pravaha as PravahaRegistry | undefined
  if (!registry) {
    throw new Error(
      "pravaha() has not run: it is not among this config's plugins, or a plugin read the registry outside its own run.",
    )
  }
  return registry
}

/** Creates the empty registry on the config's `custom.pravaha`; `pravaha()` calls it first. */
export const createRegistry = (
  config: Config,
  pravahaConfig: PravahaConfig,
): PravahaRegistry => {
  const registry: PravahaRegistry = {
    access: createAccessRegistry(),
    config: pravahaConfig,
    describers: [],
    defaultAccess: {
      collections: new Map(),
      globals: new Map(),
      own: new Map(),
      reported: new Map(),
      unnamed: [],
    },
    reservedPaths: new Map(),
    accountNav: [],
    afterPlugins: [],
    endpoints: [],
    policy: { features: new Map(), values: new Map() },
    nudges: new Map(),
    uploads: {
      altText: new Set(),
      altTextBy: new Set(),
      images: new Map(),
      public: new Set(),
      private: new Set(),
    },
  }
  config.custom = { ...config.custom, pravaha: registry }
  return registry
}

/** The site's `pravaha.config.ts`, from anywhere that holds the Payload instance or config. */
export const getPravahaConfig = (
  source: Config | Payload | SanitizedConfig,
): PravahaConfig => requirePravahaRegistry(getPayloadConfig(source)).config

/** Add a module's environment describers to the boot report. */
export const registerDescribers = (
  config: Config,
  ...describers: ConfigDescriber[]
): Config => {
  requirePravahaRegistry(config).describers.push(...describers)
  return config
}

/**
 * Declare a module's upload collections to the storage adapters: a public one
 * is served to everyone, a private one only through the access check. One in
 * `altText` gets the alt-text plugin's localized, required `alt`; one in
 * `images` is processed by Payload's Sharp transformer with its settings.
 */
export const registerUploads = (
  config: Config,
  {
    altText: altTextSlugs = [],
    altTextBy = [],
    images = {},
    public: publicSlugs = [],
    private: privateSlugs = [],
  }: {
    altText?: readonly string[]
    altTextBy?: readonly string[]
    images?: Record<string, SharpCollectionConfig>
    public?: readonly string[]
    private?: readonly string[]
  },
): Config => {
  const { uploads } = requirePravahaRegistry(config)
  for (const slug of altTextSlugs) uploads.altText.add(slug)
  for (const capability of altTextBy) uploads.altTextBy.add(capability)
  for (const [slug, settings] of Object.entries(images)) {
    uploads.images.set(slug, settings)
  }
  for (const slug of publicSlugs) uploads.public.add(slug)
  for (const slug of privateSlugs) uploads.private.add(slug)
  return config
}
