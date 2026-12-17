import {
  strictObject,
  z,
  type CollectionSlug,
  type Payload,
  type Where,
} from 'payload'
import { defineCLICommand } from 'payload/cli'

import { getSiteTimezone } from '@pravahaone/shared'
import { getInstantInZone } from '@pravahaone/shared/zones'

import {
  getAccessRegistry,
  getGrants,
  getIds,
  getRolesHeld,
  type GrantRow,
} from '../access'
import { GRANT_SUPERUSER_CONTEXT } from '../users/grants'

type Grant = GrantRow

/**
 * Returns the locations by slug; the location module's collection is named
 * rather than imported.
 */
const getLocationSlugs = async (
  payload: Payload,
  where?: Where,
): Promise<{ id: number | string; slug?: null | string }[]> =>
  (
    await payload.find({
      collection: 'locations' as CollectionSlug,
      depth: 0,
      overrideAccess: true,
      pagination: false,
      ...(where ? { where } : {}),
    })
  ).docs as { id: number | string; slug?: null | string }[]

/**
 * Returns the ids of the locations `--at` names, by slug, or an error message
 * when it names none or one the site does not have.
 */
const locationsAt = async (
  payload: Payload,
  at: string | undefined,
  roles: readonly string[],
): Promise<string | (number | string)[]> => {
  const slugs = (at ?? '')
    .split(',')
    .map((slug) => slug.trim())
    .filter(Boolean)
  if (slugs.length === 0) {
    return `${roles.join(', ')} is granted per location: name where with --at <slug,...>.`
  }
  const places = await getLocationSlugs(payload, { slug: { in: slugs } })
  const missing = slugs.filter(
    (slug) => !places.some((place) => place.slug === slug),
  )
  if (missing.length > 0)
    return `No location with the slug ${missing.join(', ')}.`
  return places.map((place) => place.id)
}

/**
 * The `payload users:list` command, which lists every account that holds a
 * role, and the roles.
 */
export const listUsers = defineCLICommand({
  description:
    'List the accounts that hold a role, and the roles. `--all` lists every account.',
  examples: ['payload users:list', 'payload users:list --all --json'],
  input: strictObject({ all: z.optional(z.boolean()) }),
  handler: async ({ args, getPayload, isJSON }) => {
    const payload = await getPayload()
    const { docs } = await payload.find({
      collection: 'users',
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })

    const slugOf = new Map(
      (docs.some((user) =>
        getGrants(user).some((grant) => getIds(grant.locations).length > 0),
      )
        ? await getLocationSlugs(payload)
        : []
      ).map((place) => [String(place.id), place.slug ?? String(place.id)]),
    )
    const users = docs
      .map((user) => ({
        email: user.email,
        grants: getGrants(user).map(({ locations, role, until }) => ({
          // Where a per-location grant holds, by slug.
          locations: getIds(locations).map((id) => slugOf.get(id) ?? id),
          role: role ?? '',
          until: until ?? null,
        })),
        inForce: getRolesHeld(getAccessRegistry(payload), user).map(
          (role) => role.key,
        ),
      }))
      .filter((user) => args.all || user.grants.length > 0)

    if (!isJSON) {
      payload.logger.info(`${users.length} account(s)`)
      for (const user of users) {
        const roles = user.grants.map(({ locations, role, until }) => {
          const state = user.inForce.includes(role) ? '' : ' (not in force)'
          const at = locations.length > 0 ? ` at ${locations.join(', ')}` : ''
          return `${role}${at}${until ? ` until ${until}` : ''}${state}`
        })
        payload.logger.info(
          `  ${user.email} -> ${roles.length ? roles.join(', ') : '(no role: an account holder)'}`,
        )
      }
    }

    return { result: { users } }
  },
})

/**
 * Returns the instant a grant given on the command line ends: a bare date is
 * the end of that day on the site's clock, and a date and time is taken as
 * written; undefined for what is no date.
 */
export const parseGrantEnd = (
  text: string,
  timeZone: string,
): Date | undefined => {
  const end = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? getInstantInZone(text, '23:59', timeZone)
    : new Date(text)
  return Number.isNaN(end.getTime()) ? undefined : end
}

/**
 * The `payload users:grant-role <email> <role...>` command, which grants
 * roles through the Local API, past the field access that keeps grants to a
 * superuser. With `BOOTSTRAP_ADMIN_EMAILS`, it is the only way
 * `core:superuser` is granted: a shell is trusted as the database's
 * credentials are, and the admin panel is not.
 */
export const grantRole = defineCLICommand({
  description:
    'Grant an account one or more roles (<module>:<role>). `payload roles:describe` lists them.',
  examples: [
    'payload users:grant-role you@example.com core:superuser',
    'payload users:grant-role desk@example.com reservation:check-in --at main-hall --until 2026-10-05 --note "autumn fair"',
  ],
  cli: {
    email: { type: 'argument', position: 0 },
    roles: { type: 'argument', position: 1 },
  },
  input: strictObject({
    at: z.optional(
      z
        .string()
        .check(
          z.describe(
            'For a role granted per location: the locations, by slug, comma-separated.',
          ),
        ),
    ),
    email: z
      .string()
      .check(
        z.minLength(3),
        z.describe('The email address of an existing user.'),
      ),
    note: z.optional(z.string()),
    roles: z
      .array(z.string())
      .check(
        z.minLength(1),
        z.describe('One or more roles, as <module>:<role>.'),
      ),
    until: z.optional(
      z
        .string()
        .check(
          z.describe(
            'When the grant ends, ISO 8601: a date is the end of that day on the site’s clock; a date and time is taken as written.',
          ),
        ),
    ),
  }),
  handler: async ({ args, getPayload }) => {
    const payload = await getPayload()
    const { roles } = getAccessRegistry(payload)
    const unknown = args.roles.filter((role) => !roles.has(role))
    if (unknown.length > 0) {
      payload.logger.error(
        `Not a role this site declares: ${unknown.join(', ')}. One of: ${[...roles.keys()].sort().join(', ')}.`,
      )
      return 1
    }
    const until = args.until
      ? parseGrantEnd(args.until, getSiteTimezone(payload))
      : null
    if (until === undefined) {
      payload.logger.error(`"${args.until}" is not a date.`)
      return 1
    }

    const user = await payload.findOne({
      collection: 'users',
      depth: 0,
      // Stored in lower case, as Payload saves an account's address.
      where: { email: { equals: args.email.trim().toLowerCase() } },
      overrideAccess: true,
    })
    if (!user) {
      payload.logger.error(`No user found with email "${args.email}".`)
      return 1
    }

    // A per-location role is granted at the locations `--at` names, added to
    // the account's row of it with the same end date, else a row of its own;
    // `--at` means nothing to a site-wide role.
    const perLocation = args.roles.filter(
      (role) => roles.get(role)?.scope === 'location',
    )
    if (args.at && perLocation.length < args.roles.length) {
      payload.logger.error(
        `--at names where a per-location role holds; ${args.roles.filter((role) => !perLocation.includes(role)).join(', ')} holds everywhere.`,
      )
      return 1
    }
    let locations: (number | string)[] = []
    if (perLocation.length > 0) {
      const at = await locationsAt(payload, args.at, perLocation)
      if (typeof at === 'string') {
        payload.logger.error(at)
        return 1
      }
      locations = at
    }
    const held = new Set(
      getRolesHeld(getAccessRegistry(payload), user).map((role) => role.key),
    )
    const added = args.roles.filter(
      (role) => perLocation.includes(role) || !held.has(role),
    )
    const endsAt = until?.toISOString() ?? null
    const sameEnd = (grant: Grant) =>
      (grant.until ? new Date(grant.until).toISOString() : null) === endsAt
    const grants = [...getGrants(user)]
    for (const role of added) {
      const row = perLocation.includes(role)
        ? grants.find((grant) => grant.role === role && sameEnd(grant))
        : undefined
      if (row) {
        row.locations = [
          ...new Set([...getIds(row.locations), ...locations.map(String)]),
        ]
        continue
      }
      grants.push({
        note: args.note ?? 'granted from a shell',
        role,
        until: until?.toISOString(),
        ...(perLocation.includes(role) ? { locations } : {}),
      })
    }
    if (added.length > 0) {
      await payload.update({
        collection: 'users',
        id: user.id,
        data: { grants } as never,
        context: {
          disableAutoTranslate: true,
          [GRANT_SUPERUSER_CONTEXT]: true,
        },
        depth: 0,
        overrideAccess: true,
      })
    }

    payload.logger.info(
      added.length > 0
        ? `Granted ${args.email}: ${added.join(', ')}`
        : `${args.email} already holds ${args.roles.join(', ')}`,
    )
    return { result: { email: args.email, granted: added } }
  },
})

/**
 * The `payload users:revoke-role <email> <role...> [--at slug,...]` command,
 * which ends grants, whoever made them; with `--at`, a per-location role's at
 * those locations only, a row left naming none ended with it.
 */
export const revokeRole = defineCLICommand({
  description:
    "End an account's grants of one or more roles; --at ends a per-location role at those locations only.",
  examples: [
    'payload users:revoke-role you@example.com content:author',
    'payload users:revoke-role desk@example.com reservation:check-in --at annex',
  ],
  cli: {
    email: { type: 'argument', position: 0 },
    roles: { type: 'argument', position: 1 },
  },
  input: strictObject({
    at: z.optional(z.string()),
    email: z.string().check(z.minLength(3)),
    roles: z.array(z.string()).check(z.minLength(1)),
  }),
  handler: async ({ args, getPayload }) => {
    const payload = await getPayload()
    const { roles } = getAccessRegistry(payload)
    let at: null | string[] = null
    if (args.at) {
      const siteWide = args.roles.filter(
        (role) => roles.get(role)?.scope !== 'location',
      )
      if (siteWide.length > 0) {
        payload.logger.error(
          `--at names where a per-location role holds; ${siteWide.join(', ')} holds everywhere.`,
        )
        return 1
      }
      const ids = await locationsAt(payload, args.at, args.roles)
      if (typeof ids === 'string') {
        payload.logger.error(ids)
        return 1
      }
      at = ids.map(String)
    }
    const user = await payload.findOne({
      collection: 'users',
      depth: 0,
      // Stored in lower case, as Payload saves an account's address.
      where: { email: { equals: args.email.trim().toLowerCase() } },
      overrideAccess: true,
    })
    if (!user) {
      payload.logger.error(`No user found with email "${args.email}".`)
      return 1
    }
    const before = getGrants(user)
    const kept = before.flatMap((grant): Grant[] => {
      if (!args.roles.includes(grant.role ?? '')) return [grant]
      if (!at) return []
      const left = getIds(grant.locations).filter((id) => !at.includes(id))
      return left.length > 0 ? [{ ...grant, locations: left }] : []
    })
    const removed = before.filter(
      (grant) =>
        args.roles.includes(grant.role ?? '') &&
        (!at || getIds(grant.locations).some((id) => at.includes(id))),
    ).length
    if (removed > 0) {
      await payload.update({
        collection: 'users',
        id: user.id,
        data: { grants: kept } as never,
        context: { disableAutoTranslate: true },
        depth: 0,
        overrideAccess: true,
      })
    }
    payload.logger.info(`Ended ${removed} grant(s) on ${args.email}`)
    return { result: { email: args.email, ended: removed } }
  },
})
