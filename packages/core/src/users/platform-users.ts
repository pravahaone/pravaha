import type {
  CollectionAfterMeHook,
  CollectionConfig,
  Config,
  Field,
} from 'payload'

import { createSetPublicIdHook } from '@pravahaone/shared/payload'
import { COLOR_SCHEMES } from '@pravahaone/theme'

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

/** Marks the users collection's preferences group, as profile makes it. */
const PREFERENCES_GROUP = 'pravahaPreferences'

/** The color scheme a person prefers: the platform's theme, among their preferences. */
const themeField: Field = {
  name: 'theme',
  type: 'select',
  options: [...COLOR_SCHEMES],
  admin: { description: createTranslatedLabel('core:users.themeDescription') },
}

/**
 * The users collection of a site without the account plugin, which
 * makes its own: Payload's password sign-in, a name
 * and `publicId`, so a site with nothing else installed can still sign in to
 * the panel. Made ahead of every module that extends it.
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
    // The id a payment processor is shown, as profile's users carry it.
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
 * The `afterMe` hook that adds what the signed-in person may do, for the
 * browser: the roles are declared on the server, so a client component
 * cannot work it out from `grants` and reads this list (`hasListedCapability` in
 * `@pravahaone/core/react`). It says nothing the person's own grants do
 * not, and no server check reads it.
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
 * The platform's part of the users collection, added once every plugin has
 * run: the grants, first in the edit view; who may
 * open the panel, make, read, change and remove an account; the
 * capabilities `/users/me` answers with, unless `pravaha()` is disabled;
 * and the color scheme among the preferences.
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
    // The panel's door is a capability the roles that need it carry, and
    // no others: `reservation:check-in` works the desk from a site page.
    admin: combineAccessRules(site.admin, can(PANEL_CAPABILITY)),
    // The superuser, or whoever creates accounts for people; what a creator
    // may fill in is a named list of fields. People make their own through
    // the sign-up flows, which do not come this way.
    create: combineAccessRules(site.create, canCreateUsers),
    // From the panel, `core.removeAccounts`, which no role carries. A person
    // closes their own from their account page, through the profile module.
    delete: combineAccessRules(site.delete, can(REMOVE_ACCOUNTS_CAPABILITY)),
    // Their own, or whoever finds people; what a finder is shown of someone
    // else is a named few fields (`access/people.ts`).
    read: combineAccessRules(site.read, canReadUsers),
    // Their own, or whoever edits people; what an editor may change on
    // someone else's record is a named list of fields.
    update: combineAccessRules(site.update, canUpdateUsers),
  } as NonNullable<CollectionConfig['access']>
  // The location module's collection, named rather than imported: core
  // composes without it.
  const locations = config.collections?.some(({ slug }) => slug === 'locations')
  users.fields = [
    grantsField({ config, locations: locations ? 'locations' : undefined }),
    ...users.fields,
  ]
  const preferences = users.fields.find(
    (field): field is Extract<Field, { type: 'collapsible' }> =>
      field.type === 'collapsible' &&
      Boolean(field.custom?.[PREFERENCES_GROUP]),
  )
  if (preferences) preferences.fields.push(themeField)
  else {
    users.fields.push({
      type: 'collapsible',
      label: createTranslatedLabel('core:users.preferences'),
      custom: { [PREFERENCES_GROUP]: true },
      admin: { initCollapsed: true },
      fields: [themeField],
    })
  }
  if (disabled) return
  users.hooks = {
    ...users.hooks,
    afterMe: [...(users.hooks?.afterMe ?? []), addCapabilities],
  }
}
