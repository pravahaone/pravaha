/*
 * Who may do what: a check names a capability (`reservation.checkInGuestsAt`)
 * and a person is granted a role (`reservation:check-in`), a bundle of
 * capabilities declared in code, never data an admin edits. The declarations
 * are the config's, kept where `pravaha()` keeps its registry and read
 * through the request, never a process global, so two
 * configs in one process never share them; declaring one thing twice is
 * harmless, two things under one key an error. Nothing but `payload/shared`
 * is imported from Payload at run time; a client component asks
 * `hasListedCapability`.
 */

import { getId } from '@pravahaone/shared'

/**
 * Words a module states a role or a capability in: English, or a record by
 * Payload's language code (`everyLanguage` of a module's translations), as
 * Payload takes a static label.
 */
export type Words = string | Record<string, string>

/** The words in `language`, else in English. */
export const getWords = (words: Words, language = 'en'): string =>
  typeof words === 'string' ? words : (words[language] ?? words.en ?? '')

/** What a check names: `<module>.<act>`. */
export type CapabilityDeclaration = {
  /**
   * Set when holding the capability makes someone one of a group a record can
   * be walled to; `label` names the group where an editor picks.
   */
  audience?: { label: string }
  /** In a sentence, what someone who has it can do. Shown in the admin's Roles view. */
  description: Words
  key: string
  /**
   * `location` when the module's checks ask where: held through a
   * per-location grant, it holds at that grant's locations only.
   */
  scope?: 'location'
}

/** A capability declared as an audience: its key, its label and who declared it. */
export type AudienceDeclaration = {
  key: string
  label: string
  module: string
}

/** What a person is granted: `<module>:<role>`, a bundle of capabilities. */
export type RoleDeclaration = {
  /**
   * In a sentence or two, what the holder is there to do: the Roles view, the
   * dashboard and `payload roles:describe` are made from it.
   */
  description: Words
  /** Whether the role is offered where roles are granted; a grant of a role that is off grants nothing. */
  enabled: boolean
  /** The capabilities it bundles; `'*'` is every capability, the superuser's alone. */
  grants: '*' | readonly string[]
  /** `<module>:<role>`. */
  key: string
  /** The role's name as the admin shows it. */
  label: Words
  /** The module that declared it. */
  module: string
  /** What the holder must have before the role's capabilities count. */
  requires: { twoFactor: boolean }
  /** `location`: each grant names the locations it holds at. */
  scope: 'location' | 'site'
}

/**
 * Who reads, finds, edits and creates an account that is not their own, as
 * the profile module registers it through `registerUsersAccess`; with core
 * alone it is the superuser. A field nobody listed is hidden from a finder.
 */
type PeopleAccess = {
  /** Capabilities whose holder may create an account for someone: `createFields`, no others. */
  create: Set<string>
  /** The top-level fields a creator may fill in on the account they create. */
  createFields: Set<string>
  /** Capabilities whose holder may change another person's record: `editFields`, no others. */
  edit: Set<string>
  /** The top-level fields an editor may change on someone else's record. */
  editFields: Set<string>
  /** Capabilities whose holder may find a person: the collection reads, `findFields` show. */
  find: Set<string>
  /** The top-level fields a finder is shown. Everything else is the reader's. */
  findFields: Set<string>
  /** Capabilities whose holder may read a person's record. */
  read: Set<string>
}

/** A config's declarations: what every access check of the site reads. */
export type AccessRegistry = {
  capabilities: Map<string, CapabilityDeclaration & { module: string }>
  /** Whether a role that asks for two-step verification is inert without it, or only reported. */
  enforceTwoFactor: boolean
  people: PeopleAccess
  roles: Map<string, RoleDeclaration>
}

/** An empty registry: no capability, no role, people found by their name alone. */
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

/** Where the declarations are read from: a config, or anything carrying one (a request, a Payload instance). */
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

/** What a config without `pravaha()` declares: nothing, so every check answers no. */
const NONE = createAccessRegistry()

/**
 * The declarations of the config `source` carries, where `pravaha()` keeps
 * them; a config without it declares nothing.
 */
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

/** Add a file to the media library: every role that attaches an image bundles it. */
export const MEDIA_UPLOAD_CAPABILITY = 'media.upload'

/** Change or remove any file in the media library. */
export const MEDIA_MANAGE_CAPABILITY = 'media.manage'

/** Change the site's identity: its name, description, social image and the like. */
export const SITE_IDENTITY_CAPABILITY = 'core.siteIdentity'

/** Run the job queue by hand; no role carries it. */
export const RUN_JOBS_CAPABILITY = 'core.runJobs'

/** Remove an account from the panel; no role carries it. */
export const REMOVE_ACCOUNTS_CAPABILITY = 'core.removeAccounts'

const CAPABILITY_KEY = /^[a-z][a-z0-9-]*\.[a-zA-Z][a-zA-Z0-9]*$/
const ROLE_NAME = /^[a-z][a-z0-9-]*$/

const isSameDeclaration = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b)

/** Declare a module's capabilities. See `registerCapabilities` in `@pravahaone/core/plugin`. */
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

/**
 * Every capability declared as an audience, in the order declared: what a
 * wall's select offers beside `public` and `member`.
 */
export const getDeclaredAudiences = (
  registry: AccessRegistry,
): AudienceDeclaration[] =>
  [...registry.capabilities.values()].flatMap(({ audience, key, module }) =>
    audience ? [{ key, label: audience.label, module }] : [],
  )

/** A role as a module writes it; `enabled` and `requires` have defaults. */
export type RoleInput = {
  description: Words
  /** Default `true`. */
  enabled?: boolean
  grants: '*' | readonly string[]
  /** The role's name within its module: `check-in` for `reservation:check-in`. */
  key: string
  label: Words
  /** Default `{ twoFactor: true }`: most roles read other people's data. */
  requires?: { twoFactor?: boolean }
  /** Default `site`; `location` when each grant names the locations it holds at. */
  scope?: 'location' | 'site'
}

/** Declare a module's roles. See `registerRoles` in `@pravahaone/core/plugin`. */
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
 * Every role's capabilities must have been declared by someone. Run once
 * the last plugin has registered (`pravaha()` does, when Payload starts).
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

/**
 * Returns the ids a relationship list holds, as text and sorted, leaving out
 * anything that is no id.
 */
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

/** A grant that counts: its role, and for a per-location role where it holds. */
type GrantHeld = { locations: string[]; role: RoleDeclaration }

const hasLapsed = (until: null | string | undefined, now: number): boolean => {
  if (!until) return false
  const at = Date.parse(until)
  // A date that cannot be read ends the grant: a mistake fails closed.
  return Number.isNaN(at) || at <= now
}

/**
 * The grants `user` holds now: not past `until`, of a role declared and
 * enabled, and for a per-location role naming a location; a grant of one
 * that names none holds nowhere.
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

/** The grants among `getGrantsHeld` that count, two-step verification read as `getRolesInForce` says. */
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
 * The roles `user` holds now: granted, not past `until`, declared and enabled.
 * The lapse is read at the check and by no job; a non-user holds none.
 */
export const getRolesHeld = (
  registry: AccessRegistry,
  user: unknown,
  now = Date.now(),
): RoleDeclaration[] => getDistinctRoles(getGrantsHeld(registry, user, now))

/**
 * The roles among `getRolesHeld` whose capabilities count: a role that asks
 * for two-step verification is inert until its holder has enrolled, once
 * the site enforces that (`access.enforceTwoFactor`).
 */
export const getRolesInForce = (
  registry: AccessRegistry,
  user: unknown,
  now = Date.now(),
): RoleDeclaration[] => getDistinctRoles(getGrantsInForce(registry, user, now))

/**
 * Where `grants` hold `capability`: `true` everywhere, else the locations of
 * the per-location grants that bundle it, none when no grant does. A
 * capability not declared per location holds everywhere through any grant
 * that bundles it.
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

/**
 * Where `user` has `capability` now: `true` everywhere, else the ids of the
 * locations their per-location grants name, none when they lack it.
 */
export const getCapabilityScope = (
  registry: AccessRegistry,
  user: unknown,
  capability: string,
): string[] | true =>
  getGrantsScope(registry, getGrantsInForce(registry, user), capability)

/** True if `user` holds `role` (`<module>:<role>`) now, for the few places that ask about a role, not an act. */
const hasRole = (
  registry: AccessRegistry,
  user: unknown,
  role: string,
): boolean => getRolesInForce(registry, user).some((held) => held.key === role)

/** True if `user` is the sitewide superuser. */
export const isSuperuser = (registry: AccessRegistry, user: unknown): boolean =>
  hasRole(registry, user, SUPERUSER_ROLE)

/**
 * True if a role `user` holds grants `capability`, anywhere; false for an
 * anonymous request, an unknown capability, a lapsed grant or a role that
 * is off. Where it holds is `getCapabilityScope`'s to say.
 */
export const hasCapability = (
  registry: AccessRegistry,
  user: unknown,
  capability: string,
): boolean => {
  const scope = getCapabilityScope(registry, user, capability)
  return scope === true || scope.length > 0
}

/** True if `user` has any of `capabilities`: a record two jobs both need to read. */
export const hasAnyCapability = (
  registry: AccessRegistry,
  user: unknown,
  ...capabilities: readonly string[]
): boolean =>
  capabilities.some((capability) => hasCapability(registry, user, capability))

/** True if `user` has every one of `capabilities`: an act that lands in two modules needs both. */
export const hasEveryCapability = (
  registry: AccessRegistry,
  user: unknown,
  ...capabilities: readonly string[]
): boolean =>
  capabilities.length > 0 &&
  capabilities.every((capability) => hasCapability(registry, user, capability))

/**
 * True if `user` has any capability a module declared, as deny-by-default access asks: by who declared it, or by its key's prefix where
 * nobody did.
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
 * True if a role `user` holds grants `capability`, in force or not yet, for
 * choosing whom to tell something; an access check asks `hasCapability`. Given a
 * location, only where it holds there; given none, a per-location holder is
 * not one, since a booking at no location is the site-wide holders'.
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

/** Every capability `user` has now, sorted; the superuser's is every one declared. */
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
