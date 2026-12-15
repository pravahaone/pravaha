import type { Config } from 'payload'

import { DONATION_SEGMENT } from '@pravahaone/payload-donation/lib'
import { getDonationOptions } from '@pravahaone/payload-donation/options'
import { DONATION_PERMISSIONS } from '@pravahaone/payload-donation/roles'
import { LOCATION_PERMISSIONS } from '@pravahaone/payload-location/roles'

import {
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { registerAccountNav, reservePaths } from '../routes'
import { createCapabilityDeclaration, declareAccess } from './declare-access'

// What the platform knows of the donation plugin: its
// capabilities and roles, deny-by-default access, its pages and the account's entry, and
// its collections' access as the audit reads it. Donation tells the
// platform none of it.

const { manageDonations: MANAGE_DONATIONS, readDonations: READ_DONATIONS } =
  DONATION_PERMISSIONS

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

const CAPABILITIES: readonly CapabilityDeclaration[] = [
  {
    key: READ_DONATIONS,
    description: inEveryLanguage('donation.capabilities.readDonations'),
  },
  {
    key: MANAGE_DONATIONS,
    description: inEveryLanguage('donation.capabilities.manageDonations'),
  },
]

// Profile's, named rather than imported: the account a donation links to is
// optional.
const FIND_USERS = 'profile.find'

/**
 * The module's preset roles. Both read other people's donations, so both ask
 * for two-step verification (the default). The administrator keeps the
 * legal entity a receipt prints, whose signature is an image; a
 * donation may be linked to its donor's account, so both find people.
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: inEveryLanguage('donation.roles.administrator.label'),
    description: inEveryLanguage('donation.roles.administrator.description'),
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      FIND_USERS,
      READ_DONATIONS,
      MANAGE_DONATIONS,
      LOCATION_PERMISSIONS.manageLegalEntities,
    ],
  },
  {
    key: 'recorder',
    label: inEveryLanguage('donation.roles.recorder.label'),
    description: inEveryLanguage('donation.roles.recorder.description'),
    grants: [PANEL_CAPABILITY, FIND_USERS, READ_DONATIONS, MANAGE_DONATIONS],
  },
]

/**
 * Registers what the platform knows of donation that no option decides;
 * `pravaha()` calls it where the plugin is installed. A disabled plugin
 * takes no donation, so the policy's feature reads off.
 */
export const registerDonation = (config: Config, disabled: boolean): void => {
  registerCapabilities(config, 'donation', CAPABILITIES)
  registerRoles(config, 'donation', ROLES)
  registerDefaultAccess(config, 'donation', {
    collections: {
      'recurring-donations': 'account-owned',
      donations: 'account-owned',
    },
  })
  registerPolicy(config, {
    features: {
      donations: {
        label: createTranslatedLabel('core:policy.donations'),
        on: () => !disabled,
      },
    },
  })
}

/**
 * Donation's part once every plugin has run: its pages and, unless the
 * plugin is disabled, the account's entry, which follow the account page
 * its options name, and its collections declared to the access audit.
 * `pravaha()`'s closing plugin calls it before the survey.
 */
export const finalizeDonation = (config: Config, disabled: boolean): void => {
  const { accountPath } = getDonationOptions(config)
  reservePaths(config, 'donation', [
    `/${DONATION_SEGMENT}/donate`,
    `/${DONATION_SEGMENT}/verify/*`,
    accountPath,
  ])
  if (!disabled) {
    registerAccountNav(config, 'donation', [
      {
        href: accountPath,
        label: 'donation.nav.donations',
        icon: 'heart',
        placement: ['account'],
        order: 50,
      },
    ])
  }
  const ledger = {
    create: createCapabilityDeclaration(MANAGE_DONATIONS),
    delete: createCapabilityDeclaration(MANAGE_DONATIONS),
    read: {
      capabilities: [READ_DONATIONS, MANAGE_DONATIONS],
      kind: 'owner',
    } as const,
    update: createCapabilityDeclaration(MANAGE_DONATIONS),
  }
  declareAccess(config, {
    collections: { 'recurring-donations': ledger, donations: ledger },
  })
}
