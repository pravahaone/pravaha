import type { CollectionAfterMeHook, CollectionConfig, Config } from 'payload'

import { createSetPublicIdHook } from '@pravahaone/shared/payload'

import {
  getAccessRegistry,
  can,
  getCapabilities,
  canCreateUsers,
  PANEL_CAPABILITY,
  canReadUsers,
  REMOVE_ACCOUNTS_CAPABILITY,
  canUpdateUsers,
} from '../access'
import {
  combineAccessRules,
  type AccessRule,
} from '../access/combine-access-rules'
import { USERS_SLUG } from '../slugs'
import { createTranslatedLabel } from '../translations/labels'
import { grantsField } from './grants'

/**
 * Returns the users collection of a site without the profile module, which
 * makes its own: Payload's password sign-in, a name and `publicId`, so a site
 * with nothing else installed can still sign in to the admin panel. It is
 * made ahead of every module that extends it.
 */
export const createFallbackUsersCollection = (): CollectionConfig => ({
  slug: USERS_SLUG,
  admin: { useAsTitle: 'email' },
  auth: true,
  // An account is not editorial content, and a history of it is a liability.
  versions: false,
  hooks: {
    afterChange: [createSetPublicIdHook({ collection: USERS_SLUG })],
  },
  fields: [
    // The id a payment processor is shown, as the profile module's users
    // carry it.
    {
      name: 'publicId',
      type: 'text',
      index: true,
      access: { update: () => false },
      admin: {
        description: createTranslatedLabel('core:users.publicIdDescription'),
        readOnly: true,
      },
    },
    { name: 'name', type: 'text' },
  ],
})

/**
 * Adds what the signed-in person may do to the `/users/me` answer, for the
 * browser, which cannot work it out from `grants` (`hasListedCapability` in
 * `@pravahaone/core/react`). No server check reads it.
 */
const addCapabilities: CollectionAfterMeHook = ({ req, response }) => {
  // From `req.user`, the document the session was read into, not from the
  // response's copy, which field access has been through.
  const answer = response as { user?: null | Record<string, unknown> }
  return answer.user
    ? {
        ...answer,
        user: {
          ...answer.user,
          capabilities: getCapabilities(getAccessRegistry(req), req.user),
        },
      }
    : response
}

/**
 * Adds the platform's part of the users collection once every plugin has
 * run: the grants, the access rules, and unless `pravaha()` is disabled the
 * capabilities `/users/me` answers with.
 */
export const extendUsersCollection = (
  config: Config,
  disabled = false,
): void => {
  const users = config.collections?.find(({ slug }) => slug === USERS_SLUG)
  if (!users) return
  // A site's own rule for each still applies, so it can only narrow ours.
  const site = (users.access ?? {}) as Record<string, AccessRule | undefined>
  users.access = {
    ...users.access,
    // Opening the admin panel is a capability the roles that need it carry,
    // and no others: `reservation:check-in` works the desk from a site page.
    admin: combineAccessRules(site.admin, can(PANEL_CAPABILITY)),
    // The superuser, or whoever creates accounts for people, from a named
    // list of fields; sign-up does not come this way.
    create: combineAccessRules(site.create, canCreateUsers),
    // In the admin panel, `core.removeAccounts`, the superuser's alone; a
    // person closes their own account through the profile module.
    delete: combineAccessRules(site.delete, can(REMOVE_ACCOUNTS_CAPABILITY)),
    // Their own, or whoever finds people; what a finder is shown of someone
    // else is a named few fields.
    read: combineAccessRules(site.read, canReadUsers),
    // Their own, or whoever edits people; what an editor may change on
    // someone else's record is a named list of fields.
    update: combineAccessRules(site.update, canUpdateUsers),
  } as NonNullable<CollectionConfig['access']>
  // Named, not imported: core composes without the location module.
  const locations = config.collections?.some(({ slug }) => slug === 'locations')
  users.fields = [
    grantsField({ config, locations: locations ? 'locations' : undefined }),
    ...users.fields,
  ]
  if (disabled) return
  users.hooks = {
    ...users.hooks,
    afterMe: [...(users.hooks?.afterMe ?? []), addCapabilities],
  }
}
