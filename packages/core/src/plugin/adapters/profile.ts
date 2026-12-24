import type { Config, Payload } from 'payload'

import {
  COOKIE_DAYS,
  defaultUsersAccess,
  getProfileOptions,
} from '@pravahaone/payload-profile/options'
import { PROFILE_PERMISSIONS } from '@pravahaone/payload-profile/roles'

import {
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import type { AccessDeclaration } from '../../access/declare'
import { PROFILE_DESCRIBERS } from '../../env'
import { describeFieldEncryption } from '../../env/profile'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry, registerUploads } from '../registry'
import {
  registerAccountNav,
  reservePaths,
  type AccountNavEntry,
} from '../routes'
import { registerUsersAccess } from '../users'
import {
  createCapabilityDeclaration,
  declareAccess,
  type AccessDeclarations,
} from './declare-access'
import { endGrantsOnClosure, recordGrantChanges } from './record-grant-changes'

const {
  manageCredentials: MANAGE_CREDENTIALS,
  updateUsers: UPDATE_USERS,
  eraseUsers: ERASE_USERS,
  writeUserRecords: WRITE_USER_RECORDS,
  manageUserRecords: MANAGE_USER_RECORDS,
  memorializeUsers: MEMORIALIZE_USERS,
  mergeUsers: MERGE_USERS,
  readUsers: READ_USERS,
  reassignUserRecords: REASSIGN_USER_RECORDS,
} = PROFILE_PERMISSIONS
/**
 * The capability to find people. Finding and creating people are the
 * platform's people access, which no permission of the profile module asks.
 */
const FIND = 'profile.find'
const CREATE = 'profile.create'

/** The site paths the account pages answer at. */
export const PROFILE_PATHS = [
  '/account',
  '/account/delete-account',
  '/account/documents',
  '/account/preferences',
  '/account/security',
  '/auth/add-email',
  '/auth/delete-account/confirm',
  '/auth/error',
  '/auth/finish-joining',
  '/auth/invitation',
  '/auth/merge/confirm',
  '/auth/revert-email',
  '/auth/sign-in-link',
  '/auth/two-factor-reset',
  '/auth/verify-email',
  '/auth/which-address',
  '/login',
  '/login/*',
] as const

/**
 * The account pages' entries in the navigation; other modules place theirs
 * between them by `order`.
 */
export const PROFILE_ACCOUNT_NAV: readonly AccountNavEntry[] = [
  {
    href: '/account',
    label: 'profile.nav.profile',
    icon: 'user-round',
    placement: ['account'],
    order: 10,
  },
  {
    href: '/account',
    label: 'profile.nav.account',
    icon: 'user-round',
    placement: ['avatar'],
    order: 10,
  },
  {
    href: '/account/security',
    label: 'profile.nav.security',
    icon: 'shield-check',
    placement: ['account'],
    order: 20,
  },
  {
    href: '/account/documents',
    label: 'profile.nav.documents',
    icon: 'file-text',
    placement: ['account'],
    order: 40,
  },
  {
    href: '/account/preferences',
    label: 'profile.nav.preferences',
    icon: 'settings-2',
    placement: ['account'],
    order: 90,
  },
]

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

const CAPABILITIES: readonly CapabilityDeclaration[] = (
  [
    [FIND, 'find'],
    [READ_USERS, 'readUsers'],
    [UPDATE_USERS, 'updateUsers'],
    [CREATE, 'create'],
    [WRITE_USER_RECORDS, 'writeUserRecords'],
    [MERGE_USERS, 'mergeUsers'],
    [MANAGE_USER_RECORDS, 'manageUserRecords'],
    [MANAGE_CREDENTIALS, 'manageCredentials'],
    [ERASE_USERS, 'eraseUsers'],
    [MEMORIALIZE_USERS, 'memorializeUsers'],
    [REASSIGN_USER_RECORDS, 'reassignUserRecords'],
  ] as const
).map(([key, name]) => ({
  key,
  description: inEveryLanguage(`profile.capabilities.${name}`),
}))

/**
 * The preset roles. Both read other people's records, so both
 * ask for two-step verification (the default). Erasing, memorializing and
 * reassigning, and what proves who a person is, are neither's.
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: inEveryLanguage('profile.roles.administrator.label'),
    description: inEveryLanguage('profile.roles.administrator.description'),
    grants: [
      PANEL_CAPABILITY,
      READ_USERS,
      UPDATE_USERS,
      CREATE,
      WRITE_USER_RECORDS,
      MERGE_USERS,
      MANAGE_USER_RECORDS,
    ],
  },
  {
    key: 'registrar',
    label: inEveryLanguage('profile.roles.registrar.label'),
    description: inEveryLanguage('profile.roles.registrar.description'),
    grants: [
      PANEL_CAPABILITY,
      READ_USERS,
      UPDATE_USERS,
      WRITE_USER_RECORDS,
      MERGE_USERS,
    ],
  },
]

/** What a finder is shown of a person, and nothing else. */
const FIND_FIELDS = ['name', 'email', 'phoneNumber']

/**
 * What an editor may change on another person's record: how to address and
 * reach them, and what the organization keeps about them, their tiers among
 * it; not what proves who they are.
 */
const EDIT_FIELDS = [
  'name',
  'givenName',
  'familyName',
  'additionalName',
  'honorificPrefix',
  'honorificSuffix',
  'pronouns',
  'gender',
  'preferredLocale',
  'timezone',
  'birthdate',
  'relationships',
  'addresses',
  'phones',
  'tiers',
]

/**
 * Registers what the platform knows of the profile module; `pravaha()` calls it
 * where its plugin is installed. A disabled plugin signs nobody in or up and
 * sets no cookie, so it adds no entry, reports only its encrypted fields and
 * turns those policy lines off; its erasure and purge still run.
 */
export const registerProfile = (config: Config, disabled: boolean): void => {
  const live =
    <T>(read: (payload: Payload) => T, off: T) =>
    (payload: Payload): T =>
      disabled ? off : read(payload)
  requirePravahaRegistry(config).describers.push(
    ...(disabled ? [describeFieldEncryption] : PROFILE_DESCRIBERS),
  )
  reservePaths(config, 'profile', PROFILE_PATHS)
  registerCapabilities(config, 'profile', CAPABILITIES)
  registerRoles(config, 'profile', ROLES)
  registerUsersAccess(config, {
    create: [CREATE],
    createFields: ['email', ...EDIT_FIELDS],
    edit: [UPDATE_USERS],
    editFields: EDIT_FIELDS,
    find: [FIND],
    findFields: FIND_FIELDS,
    read: [READ_USERS],
  })
  // Better Auth's own tables are read and written through the Local API,
  // never by a request; an account reaches its own rows of the others.
  registerDefaultAccess(config, 'profile', {
    collections: {
      accounts: 'staff',
      passkeys: 'staff',
      'pending-email-links': 'account-owned',
      rateLimits: 'staff',
      sessions: 'staff',
      twoFactors: 'staff',
      'user-documents': 'account-owned',
      'user-journal': 'staff',
      'user-merge-requests': 'staff',
      'user-notes': 'account-owned',
      verifications: 'staff',
    },
  })
  if (!disabled) registerAccountNav(config, 'profile', PROFILE_ACCOUNT_NAV)
  // A member's documents are private; a photo among them is cleaned of what
  // its camera wrote before it is stored.
  registerUploads(config, { private: ['user-documents'] })
  registerPolicy(config, {
    features: {
      appleSignIn: {
        label: createTranslatedLabel('core:profile.policy.appleSignIn'),
        on: live(
          (payload) => Boolean(getProfileOptions(payload).social.apple),
          false,
        ),
      },
      birthdate: {
        label: createTranslatedLabel('core:profile.policy.birthdate'),
        on: (payload) =>
          getProfileOptions(payload).memberPolicy.collectBirthdate,
      },
      closedAccountsErased: {
        label: createTranslatedLabel(
          'core:profile.policy.closedAccountsErased',
        ),
        on: (payload) => getProfileOptions(payload).recovery.eraseAfterWindow,
      },
      firstNameRequired: {
        label: createTranslatedLabel('core:profile.policy.firstNameRequired'),
        on: live(
          (payload) => getProfileOptions(payload).signup.requireFirstName,
          false,
        ),
      },
      // The viewer's browser loads the picture from Gravatar's servers.
      gravatar: {
        coveredBy: ['privacy', 'cookies'],
        label: createTranslatedLabel('core:profile.policy.gravatar'),
        on: live(
          (payload) => getProfileOptions(payload).avatars.gravatar,
          false,
        ),
      },
      googleSignIn: {
        label: createTranslatedLabel('core:profile.policy.googleSignIn'),
        on: live(
          (payload) => Boolean(getProfileOptions(payload).social.google),
          false,
        ),
      },
      tiers: {
        label: createTranslatedLabel('core:profile.policy.tiers'),
        on: (payload) => getProfileOptions(payload).tiers.length > 0,
      },
      // Cloudflare's check keeps its own storage in the browser.
      turnstile: {
        coveredBy: ['privacy', 'cookies'],
        label: createTranslatedLabel('core:profile.policy.turnstile'),
        on: live(
          (payload) =>
            getProfileOptions(payload).captcha?.provider ===
            'cloudflare-turnstile',
          false,
        ),
      },
    },
    values: {
      accountRecoveryDays: {
        label: createTranslatedLabel('core:profile.policy.accountRecoveryDays'),
        read: (payload) =>
          String(getProfileOptions(payload).recovery.windowDays),
      },
      ageOfMajority: {
        label: createTranslatedLabel('core:profile.policy.ageOfMajority'),
        read: (payload) =>
          String(getProfileOptions(payload).memberPolicy.ageOfMajority),
      },
      // None where a closed account is not erased by itself.
      erasureWarningDays: {
        label: createTranslatedLabel('core:profile.policy.erasureWarningDays'),
        read: (payload) => {
          const { eraseAfterWindow, warningDays } =
            getProfileOptions(payload).recovery
          return eraseAfterWindow ? String(warningDays) : null
        },
      },
      knownBrowserDays: {
        label: createTranslatedLabel('core:profile.policy.knownBrowserDays'),
        read: live(() => String(COOKIE_DAYS.knownBrowser), null),
      },
      lastSignInMethodDays: {
        label: createTranslatedLabel(
          'core:profile.policy.lastSignInMethodDays',
        ),
        read: live(() => String(COOKIE_DAYS.lastSignInMethod), null),
      },
      minimumAge: {
        label: createTranslatedLabel('core:profile.policy.minimumAge'),
        read: live(
          (payload) =>
            String(getProfileOptions(payload).memberPolicy.minimumAge),
          null,
        ),
      },
      sessionDays: {
        label: createTranslatedLabel('core:profile.policy.sessionDays'),
        read: live(() => String(COOKIE_DAYS.session), null),
      },
      trustedDeviceDays: {
        label: createTranslatedLabel('core:profile.policy.trustedDeviceDays'),
        read: live(() => String(COOKIE_DAYS.trustedDevice), null),
      },
    },
  })
}

const NOBODY: AccessDeclaration = { kind: 'nobody' }
const IDENTITY_ONLY = {
  create: NOBODY,
  delete: createCapabilityDeclaration(MANAGE_CREDENTIALS),
  read: createCapabilityDeclaration(MANAGE_CREDENTIALS),
  update: NOBODY,
}

/**
 * What each of the profile module's collections asks, by operation, as the
 * audit reads it.
 */
const PROFILE_ACCESS: AccessDeclarations = {
  accounts: IDENTITY_ONLY,
  passkeys: IDENTITY_ONLY,
  'pending-email-links': { create: NOBODY, delete: NOBODY, update: NOBODY },
  rateLimits: IDENTITY_ONLY,
  sessions: IDENTITY_ONLY,
  twoFactors: { ...IDENTITY_ONLY, delete: NOBODY },
  'user-documents': {
    create: createCapabilityDeclaration(
      WRITE_USER_RECORDS,
      MANAGE_USER_RECORDS,
    ),
    delete: createCapabilityDeclaration(MANAGE_USER_RECORDS),
    update: createCapabilityDeclaration(
      WRITE_USER_RECORDS,
      MANAGE_USER_RECORDS,
    ),
  },
  'user-journal': {
    create: createCapabilityDeclaration(
      WRITE_USER_RECORDS,
      MANAGE_USER_RECORDS,
    ),
    delete: NOBODY,
    read: createCapabilityDeclaration(WRITE_USER_RECORDS, MANAGE_USER_RECORDS),
    update: NOBODY,
  },
  'user-merge-requests': {
    create: NOBODY,
    delete: createCapabilityDeclaration(MANAGE_USER_RECORDS),
    read: createCapabilityDeclaration(MERGE_USERS, MANAGE_USER_RECORDS),
    update: createCapabilityDeclaration(MERGE_USERS, MANAGE_USER_RECORDS),
  },
  'user-notes': {
    create: createCapabilityDeclaration(
      WRITE_USER_RECORDS,
      MANAGE_USER_RECORDS,
    ),
    delete: createCapabilityDeclaration(MANAGE_USER_RECORDS),
  },
  verifications: IDENTITY_ONLY,
}

/**
 * Registers the profile module's part once every plugin has run: its
 * collections declared to the access audit, each operation wrapped so the
 * declaration is carried by a function of the platform's, and the grants on its
 * accounts journaled and ended with the account. `pravaha()`'s closing plugin
 * calls it before the survey.
 */
export const finalizeProfile = (config: Config): void => {
  const users = config.collections?.find(({ slug }) => slug === 'users')
  if (users) {
    // The platform has its own rule for each, and a site's rule narrows it:
    // the plugin's defaults are not the site's.
    const defaults: unknown[] = Object.values(defaultUsersAccess)
    users.access = Object.fromEntries(
      Object.entries(users.access ?? {}).filter(
        ([, rule]) => !defaults.includes(rule),
      ),
    )
    users.hooks = {
      ...users.hooks,
      afterChange: [...(users.hooks?.afterChange ?? []), recordGrantChanges],
      beforeChange: [...(users.hooks?.beforeChange ?? []), endGrantsOnClosure],
    }
  }
  declareAccess(config, { collections: PROFILE_ACCESS })
}
