import type { Config, Endpoint } from 'payload'

/**
 * The words a site's endpoint inventory (`access-endpoints.json`) uses for
 * who may call an endpoint:
 *
 * - `public`: anyone; the reason after a dash.
 * - `signed-in`: any account, acting on its own records.
 * - `owner`: the account the record belongs to, or the module's staff.
 * - `token`: whoever holds an unguessable, expiring link.
 * - `signature`: a webhook whose body the sender signed.
 * - `cron`: the scheduler's bearer secret, or a superuser.
 *
 * A capability (`reservation.checkInGuestsAt`) is a word too; words joined
 * by `+` are all asked.
 */
const ENDPOINT_CALLERS = [
  'cron',
  'owner',
  'public',
  'signature',
  'signed-in',
  'token',
] as const

const CAPABILITY = /^[a-z][a-z0-9-]*\.[a-zA-Z][a-zA-Z0-9]*$/

/**
 * Returns an endpoint's key, as `root GET /quick-search` or
 * `collections.donations POST /:id/send-receipt`.
 */
const getEndpointKey = (scope: string, endpoint: Endpoint): string =>
  `${scope} ${endpoint.method.toUpperCase()} ${endpoint.path}`

const getEndpoints = (endpoints: unknown): Endpoint[] =>
  Array.isArray(endpoints) ? (endpoints as Endpoint[]) : []

/**
 * Returns every endpoint the config mounts as the last plugin left it, before
 * Payload adds its REST, auth and upload routes, which collection access and
 * deny-by-default access govern.
 */
export const getMountedEndpoints = (config: Config): string[] =>
  [
    ...getEndpoints(config.endpoints).map((e) => getEndpointKey('root', e)),
    ...(config.collections ?? []).flatMap((collection) =>
      getEndpoints(collection.endpoints).map((e) =>
        getEndpointKey(`collections.${collection.slug}`, e),
      ),
    ),
    ...(config.globals ?? []).flatMap((global) =>
      getEndpoints(global.endpoints).map((e) =>
        getEndpointKey(`globals.${global.slug}`, e),
      ),
    ),
  ].sort()

/** Who may call an endpoint, with `when` for one only some settings mount. */
export type EndpointEntry = string | { when: string; who: string }

/** An endpoint the inventory and the config disagree on. */
export type EndpointFinding = {
  /** The endpoint, keyed as `getMountedEndpoints` keys it. */
  endpoint: string
  /** What is wrong with it, in a sentence. */
  detail: string
}

/**
 * Returns where the mounted endpoints and the site's inventory disagree; the
 * inventory is the check on an endpoint, which deny-by-default access never
 * covers. A finding is an endpoint mounted twice, mounted and not listed,
 * listed and not mounted without a `when`, a caller that is no word and no
 * registered capability, or `public` with no reason.
 */
export const auditEndpoints = (
  mounted: readonly string[],
  inventory: Record<string, EndpointEntry>,
  isCapability: (name: string) => boolean,
): EndpointFinding[] => {
  const findings: EndpointFinding[] = []
  const seen = new Set<string>()
  for (const endpoint of mounted) {
    if (seen.has(endpoint)) {
      findings.push({
        detail: 'is mounted twice: Payload answers the first',
        endpoint,
      })
      continue
    }
    seen.add(endpoint)
    const entry = inventory[endpoint]
    if (entry === undefined) {
      findings.push({
        detail: 'is mounted and the inventory does not say who may call it',
        endpoint,
      })
      continue
    }
    const who = typeof entry === 'string' ? entry : entry.who
    const [word = '', ...reason] = who.split(/\s+[—-]\s+/)
    const unknown = word
      .split(/\s*\+\s*/)
      .filter(
        (part) =>
          !(ENDPOINT_CALLERS as readonly string[]).includes(part) &&
          !(CAPABILITY.test(part) && isCapability(part)),
      )
    if (unknown.length) {
      findings.push({
        detail: `names ${unknown.map((part) => `"${part}"`).join(', ')}: not one of ${ENDPOINT_CALLERS.join(', ')}, or a registered capability`,
        endpoint,
      })
    } else if (word === 'public' && reason.join('').trim() === '') {
      findings.push({ detail: 'is public: say why after a dash', endpoint })
    }
  }
  for (const [endpoint, entry] of Object.entries(inventory)) {
    if (endpoint.startsWith('//') || seen.has(endpoint)) continue
    if (typeof entry === 'object' && entry.when) continue
    findings.push({
      detail: 'is in the inventory and no longer mounted',
      endpoint,
    })
  }
  return findings
}

/**
 * Returns the inventory without the endpoints this config does not mount,
 * for a site that installs fewer modules than it was written for; it adds
 * nothing. A `//` comment key stays, and so does an entry with `when`, since
 * one config cannot say whether another setting would mount it.
 */
export const pruneInventory = <Entry extends EndpointEntry>(
  inventory: Readonly<Record<string, Entry>>,
  mounted: readonly string[],
): Record<string, Entry> =>
  Object.fromEntries(
    Object.entries(inventory).filter(
      ([endpoint, entry]) =>
        endpoint.startsWith('//') ||
        mounted.includes(endpoint) ||
        typeof entry === 'object',
    ),
  )
