import type { Config, Endpoint } from 'payload'

/**
 * Who may call an endpoint, as the inventories say it:
 *
 * - `public`: anyone; the reason after a dash.
 * - `signed-in`: any account, acting on its own records.
 * - `owner`: the account the record belongs to, or the module's staff.
 * - `token`: whoever holds an unguessable, expiring link.
 * - `signature`: a webhook whose body the sender signed.
 * - `cron`: the scheduler's bearer secret, or a superuser.
 *
 * A capability (`reservation.checkInGuestsAt`) is a word too; words joined by `+`
 * are all asked.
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

/** `root GET /quick-search`, `collections.donations POST /:id/send-receipt`. */
const getEndpointKey = (scope: string, endpoint: Endpoint): string =>
  `${scope} ${endpoint.method.toUpperCase()} ${endpoint.path}`

const getEndpoints = (endpoints: unknown): Endpoint[] =>
  Array.isArray(endpoints) ? (endpoints as Endpoint[]) : []

/**
 * Every endpoint the config mounts as the last plugin left it, before Payload
 * adds its REST, auth and upload routes, which access and deny-by-default access govern.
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

/** Who may call an endpoint, and when it is mounted where only some settings mount it. */
export type EndpointEntry = string | { when: string; who: string }

/** An endpoint the inventory and the config disagree on. */
export type EndpointFinding = {
  /** The endpoint, keyed as `getMountedEndpoints` keys it. */
  endpoint: string
  /** What is wrong with it, in a sentence. */
  detail: string
}

/**
 * Holds the mounted endpoints to the site's inventory, since deny-by-default access
 * never covers an endpoint. A finding is an endpoint mounted and not listed,
 * one listed and not mounted without a `when`, a caller that is no word and
 * no registered capability, or `public` with no reason.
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
 * The inventory without the endpoints this config does not mount, for a
 * site that installs fewer modules than it was written for; it adds
 * nothing. A comment stays, and so does an entry with `when`, since no
 * one config says whether some setting would mount it.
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
