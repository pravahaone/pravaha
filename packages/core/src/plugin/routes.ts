import type { Config, Payload, SanitizedConfig, Validate } from 'payload'

import { getPayloadConfig } from '@pravahaone/shared/payload'

import { requirePravahaRegistry } from './registry'

/**
 * A locale-agnostic site path a module mounts as a route, e.g. `/store`,
 * claiming everything beneath it; `/locations/*` leaves `/locations` itself
 * to editors.
 */
export type ReservedPath = string

/** Where a signed-in user's navigation shows an entry. */
export type AccountNavPlacement = 'account' | 'avatar'

/** An entry a module adds to the signed-in user's navigation. */
export type AccountNavEntry = {
  /** Reserved path the entry links to, with an optional `#fragment`; a caller prepends the locale. */
  href: string
  /** next-intl message key in the owning module's namespace, e.g. `donation.nav.donations`. */
  label: string
  /** lucide icon name in kebab case, e.g. `heart`. */
  icon?: string
  /** `account` is the account settings navigation, `avatar` the header menu. */
  placement: AccountNavPlacement[]
  /** Lower sorts first; entries with the same order keep registration order. */
  order?: number
  /** Shown only to a holder of this capability, or of any of these; the page asks again. */
  capability?: readonly string[] | string
}

/** A navigation entry with the module that registered it. */
export type AccountNavRegistration = AccountNavEntry & { owner: string }

const PATH = /^\/[a-z0-9-]+(\/([a-z0-9-]+|\*))*$/

/**
 * `/Store/` → `/store`, throwing on anything not static. `*` is one segment
 * of anything, last or in the middle (`/locations/*\/vcard`); the first segment is always static.
 */
export const normalizePath = (path: string): ReservedPath => {
  const normalized = `/${path
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')}`
  if (!PATH.test(normalized)) {
    throw new Error(
      `"${path}" is not a reservable path: use lower-case static segments such as /store or /account/donations, /locations/* for everything beneath a path, or /locations/*/vcard for one route beneath every document.`,
    )
  }
  return normalized
}

/**
 * Whether a site path equals or lies beneath a reservation, `*` matching any
 * one segment; `/locations` does not collide with `/locations/*`.
 */
const collides = (reserved: ReservedPath, path: string): boolean => {
  const pattern = reserved.split('/').slice(1)
  const segments = path.split('/').slice(1)
  if (segments.length < pattern.length) return false
  return pattern.every(
    (segment, index) => segment === '*' || segment === segments[index],
  )
}

const getModuleRegistry = (source: Config | Payload | SanitizedConfig) =>
  requirePravahaRegistry(getPayloadConfig(source))

/**
 * Claim site paths for a module so no other module and no editor can take
 * them; a second owner of the same path throws at boot.
 */
export const reservePaths = (
  config: Config,
  owner: string,
  paths: readonly string[],
): Config => {
  const { reservedPaths } = requirePravahaRegistry(config)
  for (const raw of paths) {
    const path = normalizePath(raw)
    const holder = reservedPaths.get(path)
    if (holder && holder !== owner) {
      throw new Error(
        `${owner} cannot reserve ${path}: ${holder} already holds it.`,
      )
    }
    reservedPaths.set(path, owner)
  }
  return config
}

/** Every reservation, as `[path, owner]` pairs sorted by path. */
export const getReservedPaths = (
  source: Config | Payload | SanitizedConfig,
): [ReservedPath, string][] =>
  [...getModuleRegistry(source).reservedPaths.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )

/**
 * The owner of the reservation a site path, with or without its locale,
 * equals or lies beneath; undefined where there is none.
 */
export const findReservedPathOwner = (
  source: Config | Payload | SanitizedConfig,
  path: string,
): string | undefined => {
  const registry = getModuleRegistry(source)
  const segments = path
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
  const locales = registry.config.site.locales.map((locale) => locale.code)
  if (locales.includes(segments[0]!)) segments.shift()
  const candidate = `/${segments.join('/')}`
  if (candidate === '/') return undefined
  for (const [reserved, owner] of registry.reservedPaths) {
    if (collides(reserved, candidate)) return owner
  }
  return undefined
}

/**
 * Field validation for any value that becomes a root-level site path: a page
 * slug, a redirect source. Runs on the server for the admin UI, the REST and
 * Local APIs alike, so seeds cannot bypass it either.
 */
export const validateUnreservedPath: Validate<string> = (value, { req }) => {
  if (!value) return true
  const owner = findReservedPathOwner(req.payload.config, value)
  return owner
    ? `"${value}" is reserved by the ${owner} module and cannot be used as a site path.`
    : true
}

/** Add entries to the signed-in user's navigation on behalf of a module. */
export const registerAccountNav = (
  config: Config,
  owner: string,
  entries: readonly AccountNavEntry[],
): Config => {
  const { accountNav } = requirePravahaRegistry(config)
  for (const entry of entries) {
    const [path, fragment] = entry.href.split('#')
    const href = normalizePath(path!) + (fragment ? `#${fragment}` : '')
    accountNav.push({ ...entry, href, owner })
  }
  return config
}

/** The navigation entries for one placement, in display order. */
export const getAccountNav = (
  source: Config | Payload | SanitizedConfig,
  placement: AccountNavPlacement,
): AccountNavRegistration[] =>
  getModuleRegistry(source)
    .accountNav.filter((entry) => entry.placement.includes(placement))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
