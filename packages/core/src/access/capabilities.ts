import { getId } from '@pravahaone/shared'

/** A role's or capability's words: English, or a record by language code. */
export type Words = string | Record<string, string>

/** Returns the words in `language`, else in English. */
export const getWords = (words: Words, language = 'en'): string =>
  typeof words === 'string' ? words : (words[language] ?? words.en ?? '')

/** A capability an access check names, keyed `<module>.<act>`. */
export type CapabilityDeclaration = {
  /** The audience it puts its holders in; `label` is shown to editors. */
  audience?: { label: string }
  /** What its holder can do, in a sentence, for the Roles view. */
  description: Words
  key: string
  /** Where it applies; `'location'` limits each grant to its locations. */
  scope?: 'location'
}

/** A capability declared as an audience: its key, label and module. */
export type AudienceDeclaration = {
  key: string
  label: string
  module: string
}

/** A role: capabilities bundled under `<module>:<role>`, declared in code. */
export type RoleDeclaration = {
  /** What the holder is there to do, for the Roles view and dashboard. */
  description: Words
  /** Whether the role is on; a grant of a role that is off gives nothing. */
  enabled: boolean
  /** The capabilities it bundles; only the superuser's is `'*'`, every one. */
  grants: '*' | readonly string[]
  /** The role's key, `<module>:<role>`. */
  key: string
  /** The role's name as the admin shows it. */
  label: Words
  /** The module that declared it. */
  module: string
  /** What the holder must have before the role's capabilities count. */
  requires: { twoFactor: boolean }
  /** Where a grant applies: `'site'`, or `'location'` at its locations. */
  scope: 'location' | 'site'
}

/**
 * Who reads, finds, edits and creates other people's accounts, as
 * `registerUsersAccess` sets it; with core alone, only the superuser.
 */
type PeopleAccess = {
  /** The capabilities that create accounts, filling in `createFields` only. */
  create: Set<string>
  /** The top-level fields a creator may fill in on the account they create. */
  createFields: Set<string>
  /** The capabilities that change others' records, `editFields` only. */
  edit: Set<string>
  /** The top-level fields an editor may change on someone else's record. */
  editFields: Set<string>
  /** The capabilities that find people, who are shown `findFields`. */
  find: Set<string>
  /** The top-level fields a finder is shown; only a reader sees the rest. */
  findFields: Set<string>
  /** The capabilities whose holder may read a person's record. */
  read: Set<string>
}

/**
 * A config's declared capabilities and roles, which every check reads. It
 * is read through the request, so two configs in one process never share it.
 */
export type AccessRegistry = {
  capabilities: Map<string, CapabilityDeclaration & { module: string }>
  /** Whether a role needing two-step verification is inert without it. */
  enforceTwoFactor: boolean
  people: PeopleAccess
  roles: Map<string, RoleDeclaration>
}

/** Returns an empty registry; people are found by their name alone. */
export const createAccessRegistry = (): AccessRegistry => ({
  capabilities: new Map(),
  enforceTwoFactor: false,
  people: {
    create: new Set(),
    createFields: new Set(),
    edit: new Set(),
    editFields: new Set(),
    find: new Set(),
    findFields: new Set(['name']),
    read: new Set(),
  },
  roles: new Map(),
})

/** A config, or what carries one: a request or a Payload instance. */
export type AccessSource =
  | { config: { custom?: Record<string, unknown> } }
  | { custom?: Record<string, unknown> }
  | { payload: { config: { custom?: Record<string, unknown> } } }

const getSourceConfig = (source: AccessSource) =>
  'payload' in source
    ? source.payload.config
    : 'config' in source
      ? source.config
      : source

/** The empty registry of a config without `pravaha()`: every check fails. */
const NONE = createAccessRegistry()

/** Returns the registry `pravaha()` keeps on the config, else an empty one. */
export const getAccessRegistry = (source: AccessSource): AccessRegistry =>
  (
    getSourceConfig(source).custom?.pravaha as
      | { access?: AccessRegistry }
      | undefined
  )?.access ?? NONE

/** The one sitewide role: every capability, and alone in assigning roles. */
export const SUPERUSER_ROLE = 'core:superuser'

/** The capability that opens the admin panel. */
export const PANEL_CAPABILITY = 'core.panel'

/** The capability to change anyone's grants; only `'*'` carries it. */
export const ASSIGN_ROLES_CAPABILITY = 'core.assignRoles'

/** The capability to add media; every role that adds images bundles it. */
export const MEDIA_UPLOAD_CAPABILITY = 'media.upload'

/** The capability to change or remove any file in the media library. */
export const MEDIA_MANAGE_CAPABILITY = 'media.manage'

/** The capability to change the site's name, description and share image. */
export const SITE_IDENTITY_CAPABILITY = 'core.siteIdentity'

/** The capability to run the job queue by hand; only the superuser has it. */
export const RUN_JOBS_CAPABILITY = 'core.runJobs'

/** The capability to remove accounts in the admin panel; superuser only. */
export const REMOVE_ACCOUNTS_CAPABILITY = 'core.removeAccounts'

const CAPABILITY_KEY = /^[a-z][a-z0-9-]*\.[a-zA-Z][a-zA-Z0-9]*$/
const ROLE_NAME = /^[a-z][a-z0-9-]*$/

const isSameDeclaration = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b)

/**
 * Declares a module's capabilities (see `registerCapabilities`); throws on a
 * bad key, a missing description or label, or a conflicting redeclaration.
 */
export const declareCapabilities = (
  registry: AccessRegistry,
  module: string,
  capabilities: readonly CapabilityDeclaration[],
): void => {
  for (const { audience, description, key, scope } of capabilities) {
    if (!CAPABILITY_KEY.test(key)) {
      throw new Error(
        `Capability "${key}" is not of the form <module>.<act> (${module}).`,
      )
    }
    if (!getWords(description).trim()) {
      throw new Error(`Capability "${key}" needs a description (${module}).`)
    }
    if (audience && !audience.label.trim()) {
      throw new Error(
        `Capability "${key}" is an audience and needs a label: an editor picks it by name (${module}).`,
      )
    }
    const declared = {
      ...(audience ? { audience: { label: audience.label } } : {}),
      description,
      key,
      module,
      ...(scope ? { scope } : {}),
    }
    const existing = registry.capabilities.get(key)
    if (existing && !isSameDeclaration(existing, declared)) {
      throw new Error(
        `Capability "${key}" is declared twice, differently (${existing.module}, ${module}).`,
      )
    }
    registry.capabilities.set(key, declared)
  }
}

/** Returns the capabilities declared as audiences, in declaration order. */
export const getDeclaredAudiences = (
  registry: AccessRegistry,
): AudienceDeclaration[] =>
  [...registry.capabilities.values()].flatMap(({ audience, key, module }) =>
    audience ? [{ key, label: audience.label, module }] : [],
  )

/** A role as a module writes it; `enabled` and `requires` have defaults. */
export type RoleInput = {
  description: Words
  /**
   * Whether the role is offered where roles are granted.
   * @default true
   */
  enabled?: boolean
  grants: '*' | readonly string[]
  /** The role's name in its module: `check-in` of `reservation:check-in`. */
  key: string
  label: Words
  /**
   * What the holder needs before it counts; most roles read others' data.
   * @default { twoFactor: true }
   */
  requires?: { twoFactor?: boolean }
  /**
   * Where a grant applies: `'location'` at the locations it names.
   * @default 'site'
   */
  scope?: 'location' | 'site'
}

/**
 * Declares a module's roles (see `registerRoles`); throws on a bad key,
 * missing words, `'*'` on any role but the superuser, or a conflict.
 */
export const declareRoles = (
  registry: AccessRegistry,
  module: string,
  roles: readonly RoleInput[],
): void => {
  for (const role of roles) {
    if (!ROLE_NAME.test(module) || !ROLE_NAME.test(role.key)) {
      throw new Error(
        `Role "${module}:${role.key}" is not of the form <module>:<role>.`,
      )
    }
    if (!getWords(role.label).trim() || !getWords(role.description).trim()) {
      throw new Error(
        `Role "${module}:${role.key}" needs a label and a description: the admin's Roles view is made from them.`,
      )
    }
    const key = `${module}:${role.key}`
    if (role.grants === '*' && key !== SUPERUSER_ROLE) {
      throw new Error(
        `Role "${key}" grants everything; only ${SUPERUSER_ROLE} may.`,
      )
    }
    if (role.grants === '*' && role.scope === 'location') {
      throw new Error(`Role "${key}" grants everything, everywhere.`)
    }
    const declared: RoleDeclaration = {
      description: role.description,
      enabled: role.enabled ?? true,
      grants: role.grants === '*' ? '*' : [...role.grants].sort(),
      key,
      label: role.label,
      module,
      requires: { twoFactor: role.requires?.twoFactor ?? true },
      scope: role.scope ?? 'site',
    }
    const existing = registry.roles.get(key)
    if (existing && !isSameDeclaration(existing, declared)) {
      throw new Error(`Role "${key}" is declared twice, differently.`)
    }
    registry.roles.set(key, declared)
  }
}

/**
 * Returns a finding for each capability a role grants that nobody declares;
 * `pravaha()` calls it at start, once every plugin has registered.
 */
export const getUndeclaredGrants = ({
  capabilities,
  roles,
}: AccessRegistry): string[] => {
  const findings: string[] = []
  for (const role of roles.values()) {
    if (role.grants === '*') continue
    for (const capability of role.grants) {
      if (!capabilities.has(capability)) {
        findings.push(
          `${role.key} grants "${capability}", which no module declares`,
        )
      }
    }
  }
  return findings
}

/** A row of `users.grants`. */
export type GrantRow = {
  id?: null | string
  /** The locations a grant of a per-location role holds at, by id or read. */
  locations?: null | readonly unknown[]
  note?: null | string
  role?: null | string
  until?: null | string
}

/** Returns a document's grants, or none where it has none. */
export const getGrants = (doc: unknown): GrantRow[] => {
  const grants = (doc as { grants?: unknown } | null | undefined)?.grants
  return Array.isArray(grants) ? (grants as GrantRow[]) : []
}

/** Returns a relationship list's ids as sorted text, dropping non-ids. */
export const getIds = (values: unknown): string[] =>
  (Array.isArray(values) ? values : [])
    .map((value) => getId(value))
    .filter((id) => id !== undefined)
    .map(String)
    .sort()

type UserWithGrants = {
  grants?: GrantRow[] | null
  twoFactorEnabled?: boolean | null
}

/** A grant that counts: its role, and where a per-location one holds. */
type GrantHeld = { locations: string[]; role: RoleDeclaration }

const hasLapsed = (until: null | string | undefined, now: number): boolean => {
  if (!until) return false
  const at = Date.parse(until)
  // A date that cannot be read ends the grant: a mistake fails closed.
  return Number.isNaN(at) || at <= now
}

/**
 * Returns the grants `user` holds now, of roles declared and enabled; a
 * per-location grant naming no location holds nowhere.
 */
const getGrantsHeld = (
  { roles }: AccessRegistry,
  user: unknown,
  now: number,
): GrantHeld[] => {
  const grants = (user as null | undefined | UserWithGrants)?.grants
  if (!Array.isArray(grants)) return []
  return grants.flatMap((grant) => {
    if (!grant || typeof grant.role !== 'string') return []
    if (hasLapsed(grant.until, now)) return []
    const role = roles.get(grant.role)
    if (!role?.enabled) return []
    const locations = role.scope === 'location' ? getIds(grant.locations) : []
    if (role.scope === 'location' && locations.length === 0) return []
    return [{ locations, role }]
  })
}

/** Returns the held grants that count once two-step verification applies. */
const getGrantsInForce = (
  registry: AccessRegistry,
  user: unknown,
  now = Date.now(),
): GrantHeld[] => {
  const held = getGrantsHeld(registry, user, now)
  if (!registry.enforceTwoFactor) return held
  const enrolled = Boolean(
    (user as null | undefined | UserWithGrants)?.twoFactorEnabled,
  )
  return held.filter(({ role }) => enrolled || !role.requires.twoFactor)
}

const getDistinctRoles = (grants: GrantHeld[]): RoleDeclaration[] => [
  ...new Map(grants.map(({ role }) => [role.key, role])).values(),
]

/**
 * Returns the roles `user` holds now: granted, not past `until`, declared
 * and enabled. A lapsed grant stops counting at the next check.
 */
export const getRolesHeld = (
  registry: AccessRegistry,
  user: unknown,
  now = Date.now(),
): RoleDeclaration[] => getDistinctRoles(getGrantsHeld(registry, user, now))

/**
 * Returns the held roles that count: with `access.enforceTwoFactor`, a role
 * asking for two-step verification is inert until its holder enrolls.
 */
export const getRolesInForce = (
  registry: AccessRegistry,
  user: unknown,
  now = Date.now(),
): RoleDeclaration[] => getDistinctRoles(getGrantsInForce(registry, user, now))

/**
 * Returns where `grants` give `capability`: `true` everywhere, else the
 * locations of per-location grants that bundle it. A capability not
 * declared per location is given everywhere by any grant that bundles it.
 */
const getGrantsScope = (
  registry: AccessRegistry,
  grants: GrantHeld[],
  capability: string,
): string[] | true => {
  const perLocation =
    registry.capabilities.get(capability)?.scope === 'location'
  const at = new Set<string>()
  for (const { locations, role } of grants) {
    if (role.grants === '*') return true
    if (!role.grants.includes(capability)) continue
    if (role.scope !== 'location' || !perLocation) return true
    for (const id of locations) at.add(id)
  }
  return [...at]
}

/** Returns where `user` has `capability` now: `true`, or location ids. */
export const getCapabilityScope = (
  registry: AccessRegistry,
  user: unknown,
  capability: string,
): string[] | true =>
  getGrantsScope(registry, getGrantsInForce(registry, user), capability)

/** Returns whether `user` holds `role` (`<module>:<role>`) now. */
const hasRole = (
  registry: AccessRegistry,
  user: unknown,
  role: string,
): boolean => getRolesInForce(registry, user).some((held) => held.key === role)

/** Returns whether `user` is the sitewide superuser. */
export const isSuperuser = (registry: AccessRegistry, user: unknown): boolean =>
  hasRole(registry, user, SUPERUSER_ROLE)

/**
 * Returns whether a role `user` holds grants `capability` anywhere; false
 * for a guest, an unknown capability, a lapsed grant or a role that is off.
 */
export const hasCapability = (
  registry: AccessRegistry,
  user: unknown,
  capability: string,
): boolean => {
  const scope = getCapabilityScope(registry, user, capability)
  return scope === true || scope.length > 0
}

/** Returns whether `user` has any of `capabilities`. */
export const hasAnyCapability = (
  registry: AccessRegistry,
  user: unknown,
  ...capabilities: readonly string[]
): boolean =>
  capabilities.some((capability) => hasCapability(registry, user, capability))

/** Returns whether `user` has every one of `capabilities`; false for none. */
export const hasEveryCapability = (
  registry: AccessRegistry,
  user: unknown,
  ...capabilities: readonly string[]
): boolean =>
  capabilities.length > 0 &&
  capabilities.every((capability) => hasCapability(registry, user, capability))

/**
 * Returns whether `user` has any capability of `module`, by who declared it
 * or else by its key's prefix, as deny-by-default access asks.
 */
export const hasCapabilityInModule = (
  registry: AccessRegistry,
  user: unknown,
  module: string,
): boolean => {
  const { capabilities } = registry
  return getRolesInForce(registry, user).some(
    (role) =>
      role.grants === '*' ||
      role.grants.some(
        (capability) =>
          (capabilities.get(capability)?.module ?? capability.split('.')[0]) ===
          module,
      ),
  )
}

/**
 * Returns whether a role `user` holds grants `capability`, counted or not yet
 * under two-step verification, for choosing whom to notify. Given no
 * `location`, only sitewide grants count; given one, also grants there.
 */
export const hasGrantedCapability = (
  registry: AccessRegistry,
  user: unknown,
  capability: string,
  location?: null | number | string,
): boolean => {
  const scope = getGrantsScope(
    registry,
    getGrantsHeld(registry, user, Date.now()),
    capability,
  )
  if (scope === true) return true
  return location != null && scope.includes(String(location))
}

/** Returns every capability `user` has now, sorted; all for the superuser. */
export const getCapabilities = (
  registry: AccessRegistry,
  user: unknown,
): string[] => {
  const roles = getRolesInForce(registry, user)
  if (roles.some((role) => role.grants === '*')) {
    return [...registry.capabilities.keys()].sort()
  }
  return [
    ...new Set(
      roles.flatMap((role) => (role.grants === '*' ? [] : role.grants)),
    ),
  ].sort()
}
