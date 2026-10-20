import {
  userIsSuperuser,
  userHasPermissionIn,
  type AccessRegistry,
} from './capabilities'

// What a module registers a collection or global with deny-by-default access as: `public-read`, anyone reads and writing is a job;
// `account-owned`, a signed-in account reaches it, its own access narrows that
// to the owner's rows and the rest is a job; `staff`, reading is a job too.
type DefaultAccessKind = 'account-owned' | 'public-read' | 'staff'

/** A registration with deny-by-default access; `create: 'anyone'` is for what a visitor writes with no account, a form's submission. */
export type DefaultAccessEntry = {
  /** Refused whatever `access.denyByDefault` says: Payload's own collections, which take no access from a config. */
  always?: true
  create?: 'anyone'
  /**
   * An `account-owned` record a visitor reaches too, its own access
   * narrowing them to what they hold the secret of: a guest's cart.
   */
  guests?: true
  kind: DefaultAccessKind
  /** The module whose capabilities are the job: `<module>.*`. */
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
 * Access is denied unless declared: Payload lets any signed-in user (here,
 * every account holder) through an operation a collection does not name.
 * AND-ed with each collection's and global's own access (`baseAccess`), the
 * floor only takes away, passing the superuser, a capability of the owning
 * module, a `public-read` read and a signed-in account on an `account-owned`
 * record, or a visitor where it lets `guests` in. Custom endpoints are
 * beyond it and listed by `check-access`; fields, jobs and a Local API call
 * that overrides access are beyond it and held by their own suites.
 */
export const defaultAccessVerdict = ({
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
  if (userIsSuperuser(access, user)) return { allowed: true }
  if (!entry) {
    return {
      allowed: false,
      reason:
        'no module registered it with deny-by-default access, so it is the superuser’s alone',
    }
  }
  if (userHasPermissionIn(access, user, entry.module)) return { allowed: true }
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
