import type { Access, Config, Payload } from 'payload'

import { getRolesInForce } from '../access/capabilities'
import {
  combineAccessRules,
  type AccessRule,
} from '../access/combine-access-rules'
import {
  canAgentReach,
  DEFAULT_ACCESS_OPERATIONS,
  getDefaultAccessVerdict,
  isAgentRequest,
  type DefaultAccessEntry,
  type DefaultAccessOperation,
} from '../access/default-access'
import { requirePravahaRegistry, type PravahaRegistry } from './registry'

type Registration =
  | DefaultAccessEntry['kind']
  | Omit<DefaultAccessEntry, 'module'>

const buildDefaultAccessEntry = (
  module: string,
  registration: Registration,
): DefaultAccessEntry =>
  typeof registration === 'string'
    ? { kind: registration, module }
    : { ...registration, module }

/**
 * Registers a module's collections and globals with deny-by-default access.
 * A collection nobody registers is the superuser's alone once
 * deny-by-default access refuses, so a forgotten one fails closed.
 *
 * @example
 * ```ts
 * registerDefaultAccess(config, 'content', {
 *   collections: {
 *     posts: 'public-read',
 *     'form-submissions': { kind: 'staff', create: 'anyone' },
 *   },
 * })
 * ```
 */
export const registerDefaultAccess = (
  config: Config,
  module: string,
  {
    collections = {},
    globals = {},
  }: {
    collections?: Record<string, Registration>
    globals?: Record<string, Registration>
  },
): Config => {
  const { defaultAccess } = requirePravahaRegistry(config)
  for (const [slug, registration] of Object.entries(collections)) {
    defaultAccess.collections.set(
      slug,
      buildDefaultAccessEntry(module, registration),
    )
  }
  for (const [slug, registration] of Object.entries(globals)) {
    defaultAccess.globals.set(
      slug,
      buildDefaultAccessEntry(module, registration),
    )
  }
  return config
}

const describeUser = (registry: PravahaRegistry, user: unknown): string => {
  if (!user) return 'a visitor'
  const roles = getRolesInForce(registry.access, user).map((role) => role.key)
  return roles.length > 0 ? roles.sort().join(' + ') : 'an account holder'
}

/**
 * Returns deny-by-default access as Payload's `baseAccess`. When
 * `access.denyByDefault` is `'enforce'` it refuses; when it is `'report'` it
 * refuses nothing and logs, once for each, what it alone would have
 * refused: an operation the collection's own access lets through and
 * deny-by-default access would not. What both refuse is not logged.
 * `'report'` is for trying a site's own additions before they are enforced.
 * An agent's request outside `access.agents` is refused either way.
 */
export const createDefaultAccess = (
  registry: PravahaRegistry,
  kind: 'collections' | 'globals',
  operation: DefaultAccessOperation,
): Access => {
  return async (args) => {
    const { req } = args
    const slug = (args as { slug?: string }).slug
    // An agent's request, in either mode: only what the site listed.
    if (
      isAgentRequest(req) &&
      !canAgentReach(registry.config.access.agents, kind, slug, operation)
    ) {
      return false
    }
    const verdict = getDefaultAccessVerdict({
      access: registry.access,
      entry: slug ? registry.defaultAccess[kind].get(slug) : undefined,
      operation,
      user: req.user,
    })
    if (verdict.allowed) return true
    const entry = slug ? registry.defaultAccess[kind].get(slug) : undefined
    if (registry.config.access.denyByDefault === 'enforce' || entry?.always)
      return false

    // With `'report'`: would the collection itself have let this through?
    const own = registry.defaultAccess.own.get(`${kind}.${slug}.${operation}`)
    let passes: unknown
    try {
      passes = own ? await own(args) : Boolean(req.user)
    } catch {
      passes = false
    }
    if (passes) {
      const line = `${operation} ${kind === 'globals' ? 'global ' : ''}${slug ?? '(unknown)'} by ${describeUser(registry, req.user)}: ${verdict.reason}`
      const seen = registry.defaultAccess.reported.get(line) ?? 0
      registry.defaultAccess.reported.set(line, seen + 1)
      if (seen === 0) {
        req.payload.logger.warn(
          `denyByDefault: would refuse ${line} (access.denyByDefault is "report": nothing is refused)`,
        )
      }
    }
    return true
  }
}

const GLOBAL_OPERATIONS = ['read', 'readVersions', 'update'] as const

/**
 * The operations a collection must name, or Payload allows any signed-in user.
 */
const MUST_NAME = ['create', 'delete', 'read', 'update'] as const

/**
 * Returns each of core's rules joined with the site's of the same name, and
 * the site's others as they are.
 */
const combineSiteRules = (
  site: Record<string, AccessRule | undefined> | undefined,
  core: Record<string, AccessRule>,
): Record<string, AccessRule> => ({
  ...(site as Record<string, AccessRule>),
  ...Object.fromEntries(
    Object.entries(core).map(([operation, rule]) => [
      operation,
      combineAccessRules(
        // Payload falls back from `validate` to `update`; so does the site's.
        site?.[operation] ??
          (operation === 'validate' ? site?.update : undefined),
        rule,
      ),
    ]),
  ),
})

/**
 * Installs deny-by-default access on the config, beside a site's own;
 * `pravaha()` calls it.
 */
export const installDefaultAccess = (
  config: Config,
  registry: PravahaRegistry,
): void => {
  const site = config.baseAccess as
    | Record<'collections' | 'globals', Record<string, AccessRule> | undefined>
    | undefined
  const core = {
    collections: {
      ...Object.fromEntries(
        DEFAULT_ACCESS_OPERATIONS.map((operation) => [
          operation,
          createDefaultAccess(registry, 'collections', operation),
        ]),
      ),
      // Payload's on-demand validation (the Publish button checks every
      // language with it before it publishes them all) follows the update
      // rule: whoever may change a document may ask whether a change
      // would pass. It runs every `beforeValidate` and `beforeChange` hook
      // without saving, so a hook with a side effect skips
      // `operation: 'validate'`.
      validate: createDefaultAccess(registry, 'collections', 'update'),
    },
    globals: {
      ...Object.fromEntries(
        GLOBAL_OPERATIONS.map((operation) => [
          operation,
          createDefaultAccess(registry, 'globals', operation),
        ]),
      ),
      validate: createDefaultAccess(registry, 'globals', 'update'),
    },
  }
  config.baseAccess = {
    collections: combineSiteRules(site?.collections, core.collections),
    globals: combineSiteRules(site?.globals, core.globals),
  } as Config['baseAccess']
}

/**
 * Keeps each collection's and global's own access for the report, and notes
 * the operations left to Payload's default. `pravaha()`'s closing plugin
 * calls it once every plugin has run.
 */
export const surveyAccess = (
  config: Config,
  registry: PravahaRegistry,
): void => {
  const { own, unnamed } = registry.defaultAccess
  for (const collection of config.collections ?? []) {
    const access = (collection.access ?? {}) as Record<
      string,
      Access | undefined
    >
    for (const operation of DEFAULT_ACCESS_OPERATIONS) {
      own.set(`collections.${collection.slug}.${operation}`, access[operation])
    }
    for (const operation of MUST_NAME) {
      if (!access[operation]) unnamed.push(`${collection.slug}.${operation}`)
    }
  }
  for (const global of config.globals ?? []) {
    const access = (global.access ?? {}) as Record<string, Access | undefined>
    for (const operation of GLOBAL_OPERATIONS) {
      own.set(`globals.${global.slug}.${operation}`, access[operation])
    }
    for (const operation of ['read', 'update'] as const) {
      if (!access[operation])
        unnamed.push(`${global.slug} (global).${operation}`)
    }
  }
}

/**
 * Logs at boot what deny-by-default access cannot cover: collections and
 * globals no module registered (the superuser's alone once it refuses), and
 * operations left to Payload's default, which allows any signed-in user and,
 * here, every account holder.
 */
export const reportDefaultAccess = (
  payload: Payload,
  registry: PravahaRegistry,
): void => {
  const { collections, globals, unnamed } = registry.defaultAccess
  const unregistered = [
    ...payload.config.collections
      .map((collection) => collection.slug)
      .filter((slug) => !collections.has(slug) && !slug.startsWith('payload-')),
    ...payload.config.globals
      .map((global) => global.slug)
      .filter((slug) => !globals.has(slug))
      .map((slug) => `${slug} (global)`),
  ]
  const mode = registry.config.access.denyByDefault
  if (unregistered.length > 0) {
    payload.logger.warn(
      `denyByDefault (${mode}): no module registered ${unregistered.join(', ')}; ${mode === 'enforce' ? 'they are the superuser’s alone' : 'they would be the superuser’s alone'}`,
    )
  }
  const named = unnamed.filter((entry) => !entry.startsWith('payload-'))
  if (named.length > 0) {
    payload.logger.warn(
      `denyByDefault (${mode}): left to Payload’s default, any signed-in user: ${named.join(', ')}`,
    )
  }
}
