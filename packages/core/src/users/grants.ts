import { APIError } from 'payload'
import type { CollectionSlug, Config, Field, FieldHook } from 'payload'

import { getId } from '@pravahaone/shared'

import {
  getAccessRegistry,
  ASSIGN_ROLES_CAPABILITY,
  canReadGrantsField,
  SUPERUSER_ROLE,
  hasCapability,
  getIds,
} from '../access'
import { USERS_SLUG } from '../slugs'
import { createTranslatedLabel } from '../translations/labels'

// server-strings: staff — only a superuser changes grants, in `/admin` or from a shell

/**
 * Set on a Local API write's `context` by the two places that may grant the
 * superuser role: `payload users:grant-role` and `BOOTSTRAP_ADMIN_EMAILS`.
 * Both sit in the trust tier of the database's credentials. No request can
 * set it, so a superuser whose account is taken over cannot mint another.
 */
export const GRANT_SUPERUSER_CONTEXT = 'pravahaGrantSuperuser'

type Row = {
  grantedAt?: null | string
  locations?: null | unknown[]
  grantedBy?: null | number | string | { id: number | string }
  id?: null | string
  note?: null | string
  role?: null | string
  until?: null | string
}

const sameIds = (a: unknown, b: unknown): boolean =>
  getIds(a).join() === getIds(b).join()

/**
 * What a change to `grants` may be. A row that was already there is left as
 * it was but for its end date, note and locations: its role and its stamps
 * are not the form's to rewrite. A new row must name a role this site
 * declares and has on, is stamped with who granted it and when, and is never
 * the superuser's unless the write says it comes from a shell. A
 * per-location role's row names a location or more, and a site-wide role's
 * none.
 */
const normalizeGrants: FieldHook = ({ context, previousValue, req, value }) => {
  if (!Array.isArray(value)) return value
  const before = new Map(
    (Array.isArray(previousValue) ? (previousValue as Row[]) : [])
      .filter((row) => row?.id)
      .map((row) => [row.id as string, row]),
  )
  const { roles } = getAccessRegistry(req)
  const now = new Date().toISOString()

  // A saved row whose locations the write leaves as they were stands, even
  // empty: a location deleted under it ends it there, and the account stays
  // saveable (it holds nowhere).
  const placed = (row: Row, was?: Row): Row => {
    const role = typeof row.role === 'string' ? roles.get(row.role) : undefined
    if (role?.scope !== 'location') return { ...row, locations: [] }
    if (was && sameIds(was.locations, row.locations)) return row
    if (!Array.isArray(row.locations) || row.locations.length === 0) {
      throw new APIError(
        `${role.key} is granted per location: name the locations it holds at.`,
        400,
      )
    }
    return row
  }

  return (value as Row[]).map((row) => {
    const was = row.id ? before.get(row.id) : undefined
    if (was) {
      return placed(
        {
          ...row,
          grantedAt: was.grantedAt ?? null,
          grantedBy: getId(was.grantedBy) ?? null,
          role: was.role,
        },
        was,
      )
    }
    const role = typeof row.role === 'string' ? roles.get(row.role) : undefined
    if (!role) {
      throw new APIError(
        `"${String(row.role)}" is not a role this site declares. \`payload roles:describe\` lists them.`,
        400,
      )
    }
    if (!role.enabled) {
      throw new APIError(
        `${role.key} is shipped but not enabled on this site; enable it in the site's config before granting it.`,
        400,
      )
    }
    if (
      role.key === SUPERUSER_ROLE &&
      context?.[GRANT_SUPERUSER_CONTEXT] !== true
    ) {
      throw new APIError(
        `${SUPERUSER_ROLE} is granted from a shell (\`payload users:grant-role\`) or by BOOTSTRAP_ADMIN_EMAILS, never from here.`,
        403,
      )
    }
    return placed({
      ...row,
      grantedAt: now,
      grantedBy: req.user?.id ?? null,
    })
  })
}

/**
 * `users.grants`: the roles an account holds. Rows,
 * not a select, so a grant can end on a date and says who made it; `role` is
 * text checked against the roles declared in code, not a database enum, so a
 * role comes or goes without a migration.
 *
 * Field-level access is the privilege boundary, not collection access: an
 * account holder may update their own document, so without `create` and
 * `update` pinned here the same path would let anyone grant themselves a
 * role. Payload drops a field the request may not write rather than
 * erroring, so the escalation fails closed. `read` is the holder's own and
 * whoever assigns roles: a person seeing their own grants is harmless and
 * the profile shows them.
 *
 * An account with no rows is an account holder and nothing more; there is no
 * baseline role.
 */
export const grantsField = ({
  config,
  locations,
}: {
  config: Config
  /** The locations collection's slug, where the site has one: per-location roles name theirs. */
  locations?: string
}): Field => ({
  name: 'grants',
  type: 'array',
  access: {
    create: ({ req }) =>
      hasCapability(getAccessRegistry(req), req.user, ASSIGN_ROLES_CAPABILITY),
    // The account's, not the person's: whoever reads people does not
    // thereby read who holds which role.
    read: canReadGrantsField,
    update: ({ req }) =>
      hasCapability(getAccessRegistry(req), req.user, ASSIGN_ROLES_CAPABILITY),
  },
  admin: {
    description: createTranslatedLabel('core:grants.description'),
    components: { RowLabel: '@pravahaone/core/client#GrantRowLabel' },
    initCollapsed: false,
  },
  hooks: { beforeChange: [normalizeGrants] },
  labels: {
    plural: createTranslatedLabel('core:grants.plural'),
    singular: createTranslatedLabel('core:grants.singular'),
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'role',
          type: 'text',
          required: true,
          index: true,
          admin: {
            components: { Field: '@pravahaone/core/admin#GrantRoleField' },
            description: createTranslatedLabel('core:grants.roleDescription'),
          },
        },
        {
          name: 'until',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayAndTime' },
            description: createTranslatedLabel('core:grants.untilDescription'),
          },
        },
      ],
    },
    ...(locations
      ? [
          {
            name: 'locations',
            type: 'relationship',
            relationTo: locations as CollectionSlug,
            hasMany: true,
            admin: {
              // Shown for a per-location role; the registry is read when
              // the form is built, once every module has declared its roles.
              condition: (_data, sibling) =>
                getAccessRegistry(config).roles.get(String(sibling?.role))
                  ?.scope === 'location',
              description: createTranslatedLabel(
                'core:grants.locationsDescription',
              ),
            },
            // Where a grant holds, not a record about the location.
            custom: { excludeFromRecordsRegistry: true },
          } satisfies Field,
        ]
      : []),
    {
      name: 'note',
      type: 'text',
      admin: {
        description: createTranslatedLabel('core:grants.noteDescription'),
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'grantedBy',
          type: 'relationship',
          relationTo: USERS_SLUG,
          admin: { readOnly: true },
          // Who granted the role: a stamp, not a record the granter holds.
          custom: { excludeFromRecordsRegistry: true },
        },
        {
          name: 'grantedAt',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayAndTime' },
            readOnly: true,
          },
        },
      ],
    },
  ],
})
