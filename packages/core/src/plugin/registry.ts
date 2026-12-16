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
 * What modules hand to the platform while the config is assembled, kept on
 * `config.custom` so any plugin reaches it without importing another module.
 * A module that runs before `pravaha()` creates it gets an ordering error.
 */
export type PravahaRegistry = {
  /** The declared capabilities, roles and people access every check reads. */
  access: AccessRegistry
  /** The site's validated `pravaha.config.ts`. */
  config: PravahaConfig
  /** Contributors to the boot report and `payload config:show`. */
  describers: ConfigDescriber[]
  /** Deny-by-default registrations by slug, and what it refused since boot. */
  defaultAccess: {
    collections: Map<string, DefaultAccessEntry>
    globals: Map<string, DefaultAccessEntry>
    /** Each collection's and global's own access, by `<kind>.<slug>.<op>`. */
    own: Map<string, Access | undefined>
    reported: Map<string, number>
    /** The operations left to Payload's default: any signed-in user. */
    unnamed: string[]
  }
  /** Site paths modules mount as routes, by the module that holds each. */
  reservedPaths: Map<ReservedPath, string>
  /** Entries modules add to the signed-in user's navigation. */
  accountNav: AccountNavRegistration[]
  /** Steps that run once every plugin has, to read later registrations. */
  afterPlugins: ((config: Config, registry: PravahaRegistry) => void)[]
  /** Every mounted endpoint, as `root GET /path` or `collections.<slug> …`. */
  endpoints: string[]
  /** Upload collections by who may fetch their files. */
  uploads: UploadRegistrations
  /** The values and features a legal document may name, by name. */
  policy: PolicyRegistrations
  /** What the dashboard asks of staff, by module, in registration order. */
  nudges: Map<string, AdminNudgeSource>
}

/** Upload collections, public and private, for the storage adapters. */
export type UploadRegistrations = {
  public: Set<string>
  private: Set<string>
  /** Collections whose images carry alt text in every locale. */
  altText: Set<string>
  /** Capabilities that may ask the vision model for alt text. */
  altTextBy: Set<string>
  /** Each collection's Sharp settings: its limits and variants. */
  images: Map<string, SharpCollectionConfig>
}

/** Returns the registry on the config; throws where `pravaha()` has not run. */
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

/** Creates the empty registry on `custom.pravaha`; `pravaha()` calls it. */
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

/** Returns the site's `pravaha.config.ts` from a Payload instance or config. */
export const getPravahaConfig = (
  source: Config | Payload | SanitizedConfig,
): PravahaConfig => requirePravahaRegistry(getPayloadConfig(source)).config

/** Adds a module's environment describers to the boot report. */
export const registerDescribers = (
  config: Config,
  ...describers: ConfigDescriber[]
): Config => {
  requirePravahaRegistry(config).describers.push(...describers)
  return config
}

/**
 * Declares a module's upload collections: a public one is served to everyone,
 * a private one only through the access check. One in `altText` gets a
 * localized, required `alt`; one in `images` goes through Sharp.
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
