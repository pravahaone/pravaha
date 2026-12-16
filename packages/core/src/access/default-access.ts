import {
  isSuperuser,
  hasCapabilityInModule,
  type AccessRegistry,
} from './capabilities'

/**
 * How a module registers a collection or global with deny-by-default access:
 *
 * - `public-read`: anyone reads; writing needs a capability of the module.
 * - `account-owned`: any signed-in account reaches it, its own access
 *   narrowing that to the owner's rows; the rest needs a capability.
 * - `staff`: reading needs a capability too.
 */
type DefaultAccessKind = 'account-owned' | 'public-read' | 'staff'

/** A collection's or global's registration with deny-by-default access. */
export type DefaultAccessEntry = {
  /** Whether it is refused whatever `access.denyByDefault` says. */
  always?: true
  /** `'anyone'` where a visitor creates with no account (a form submission). */
  create?: 'anyone'
  /**
   * Whether an `account-owned` collection lets a visitor in, its own access
   * narrowing them to what they hold the secret of (a guest's cart).
   */
  guests?: true
  kind: DefaultAccessKind
  /** The module whose capabilities open the collection: `<module>.*`. */
  module: string
}

/** Every operation deny-by-default access decides on a collection. */
export const DEFAULT_ACCESS_OPERATIONS = [
  'create',
  'delete',
  'read',
  'readVersions',
  'unlock',
  'update',
] as const

export type DefaultAccessOperation = (typeof DEFAULT_ACCESS_OPERATIONS)[number]

export type DefaultAccessVerdict =
  | { allowed: true }
  | { allowed: false; reason: string }

/**
 * Returns whether deny-by-default access lets `user` through `operation`,
 * with the reason when not. It runs beside each collection's own access
 * (`baseAccess`) and only takes away, letting through the superuser, a
 * capability of the owning module, a `public-read` read, a `create: 'anyone'`
 * create, an account on an `account-owned` record, and `guests`. Endpoints,
 * fields, jobs and Local API calls that override access are outside it.
 */
export const getDefaultAccessVerdict = ({
  access,
  entry,
  operation,
  user,
}: {
  access: AccessRegistry
  entry: DefaultAccessEntry | undefined
  operation: DefaultAccessOperation
  user: unknown
}): DefaultAccessVerdict => {
  if (isSuperuser(access, user)) return { allowed: true }
  if (!entry) {
    return {
      allowed: false,
      reason:
        'no module registered it with deny-by-default access, so it is the superuser’s alone',
    }
  }
  if (hasCapabilityInModule(access, user, entry.module))
    return { allowed: true }
  if (operation === 'read' && entry.kind === 'public-read')
    return { allowed: true }
  if (operation === 'create' && entry.create === 'anyone')
    return { allowed: true }
  if (
    entry.kind === 'account-owned' &&
    (user || entry.guests) &&
    operation !== 'readVersions'
  ) {
    return { allowed: true }
  }
  return {
    allowed: false,
    reason: user
      ? `it is ${entry.kind} and this account has no capability of ${entry.module}`
      : `it is ${entry.kind} and nobody is signed in`,
  }
}

/** What `pravaha.config.ts` lets an agent reach (`access.agents`). */
export type AgentReach = Record<
  'delete' | 'publish' | 'read' | 'write',
  readonly string[]
>

/** Returns whether a request came through Payload's MCP endpoint. */
export const isAgentRequest = (req: { payloadAPI?: string }): boolean =>
  req.payloadAPI === 'MCP'

/**
 * Returns whether an agent may attempt `operation`, before its person's own
 * access: listed collections only, never a global or an edit lock, and a
 * delete only where listed. It only takes away, for the superuser's too.
 */
export const canAgentReach = (
  agents: AgentReach,
  kind: 'collections' | 'globals',
  slug: string | undefined,
  operation: DefaultAccessOperation,
): boolean => {
  if (kind === 'globals' || !slug) return false
  switch (operation) {
    case 'read':
    case 'readVersions':
      return agents.write.includes(slug) || agents.read.includes(slug)
    case 'create':
    case 'update':
      return agents.write.includes(slug)
    case 'delete':
      return agents.delete.includes(slug)
    default:
      return false
  }
}
