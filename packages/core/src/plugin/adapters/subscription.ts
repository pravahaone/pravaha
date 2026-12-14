import type { Config } from 'payload'

import {
  ISSUES_SLUG,
  SUBSCRIBERS_SLUG,
  SUBSCRIPTION_PATHS,
  SUPPRESSIONS_SLUG,
  subscriptionOptions,
} from '@pravahaone/payload-subscription/options'
import { SUBSCRIPTION_PERMISSIONS } from '@pravahaone/payload-subscription/roles'

import {
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import { describeSubscription } from '../../env/subscription'
import { everyLanguage, tr } from '../../translations/labels'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { pravahaRegistry } from '../registry'
import { registerAccountNav, reservePaths } from '../routes'
import { asks, declareAccess, type AccessDeclarations } from './declare-access'

// What the platform knows of the subscription plugin:
// its capabilities and roles, deny-by-default access, its paths and navigation, and its
// collections' access as the audit reads it. The plugin tells the platform
// none of it.

const {
  manageIssueRecords: MANAGE_ISSUE_RECORDS,
  manageSubscribers: MANAGE_SUBSCRIBERS,
  removeSuppressions: REMOVE_SUPPRESSIONS,
  readIssues: READ_ISSUES,
  resendIssues: RESEND_ISSUES,
} = SUBSCRIPTION_PERMISSIONS

const described = (
  key: string,
  name: keyof typeof SUBSCRIPTION_PERMISSIONS,
): CapabilityDeclaration => ({
  key,
  description: everyLanguage(
    (file) => file.core[`subscription.capabilities.${name}`],
  ),
})

const CAPABILITIES: readonly CapabilityDeclaration[] = [
  described(READ_ISSUES, 'readIssues'),
  described(MANAGE_SUBSCRIBERS, 'manageSubscribers'),
  described(RESEND_ISSUES, 'resendIssues'),
  // Declared, and bundled by no role: the superuser's alone.
  described(MANAGE_ISSUE_RECORDS, 'manageIssueRecords'),
  described(REMOVE_SUPPRESSIONS, 'removeSuppressions'),
]

/** Both read who receives mail, so both ask for two-step verification (the default). */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: everyLanguage(
      (file) => file.core['subscription.roles.administrator.label'],
    ),
    description: everyLanguage(
      (file) => file.core['subscription.roles.administrator.description'],
    ),
    grants: [PANEL_CAPABILITY, READ_ISSUES, MANAGE_SUBSCRIBERS, RESEND_ISSUES],
  },
  {
    key: 'list-manager',
    label: everyLanguage(
      (file) => file.core['subscription.roles.list-manager.label'],
    ),
    description: everyLanguage(
      (file) => file.core['subscription.roles.list-manager.description'],
    ),
    enabled: false,
    grants: [PANEL_CAPABILITY, READ_ISSUES, MANAGE_SUBSCRIBERS],
  },
]

const WORKS_THE_LISTS = {
  create: asks(MANAGE_SUBSCRIBERS),
  delete: asks(MANAGE_SUBSCRIBERS),
  read: asks(MANAGE_SUBSCRIBERS),
  update: asks(MANAGE_SUBSCRIBERS),
}

/** What each of its collections asks, by operation, as the audit reads it. */
const SUBSCRIPTION_ACCESS: AccessDeclarations = {
  [ISSUES_SLUG]: {
    create: asks(MANAGE_ISSUE_RECORDS),
    delete: asks(MANAGE_ISSUE_RECORDS),
    read: asks(READ_ISSUES),
    update: asks(MANAGE_ISSUE_RECORDS),
  },
  [SUBSCRIBERS_SLUG]: WORKS_THE_LISTS,
  [SUPPRESSIONS_SLUG]: {
    ...WORKS_THE_LISTS,
    delete: asks(REMOVE_SUPPRESSIONS),
    update: asks(REMOVE_SUPPRESSIONS),
  },
}

/**
 * Registers what the platform knows of subscription; `pravaha()` calls it
 * where the plugin is installed. A disabled plugin sends no newsletter, so
 * the policy's feature reads off; its webhook stays, and so does its report.
 */
export const withSubscription = (config: Config, disabled: boolean): void => {
  pravahaRegistry(config).describers.push(describeSubscription)
  registerCapabilities(config, 'subscription', CAPABILITIES)
  registerRoles(config, 'subscription', ROLES)
  registerDefaultAccess(config, 'subscription', {
    collections: {
      [ISSUES_SLUG]: 'staff',
      [SUBSCRIBERS_SLUG]: 'staff',
      [SUPPRESSIONS_SLUG]: 'staff',
    },
  })
  registerPolicy(config, {
    features: {
      newsletters: {
        label: tr('core:policy.newsletters'),
        on: () => !disabled,
      },
    },
  })
}

/**
 * Subscription's part once every plugin has run: its paths and, unless the
 * plugin is disabled, its navigation, which follow the account page its
 * options name, and its collections declared to the access audit, each
 * operation wrapped so the declaration rides on a function of the
 * platform's. `pravaha()`'s closing plugin calls it before the survey.
 */
export const closeSubscription = (config: Config, disabled: boolean): void => {
  const { accountPath } = subscriptionOptions(config)
  reservePaths(config, 'subscription', [...SUBSCRIPTION_PATHS, accountPath])
  if (!disabled)
    registerAccountNav(config, 'subscription', [
      {
        href: accountPath,
        label: 'subscription.nav.notifications',
        icon: 'bell',
        placement: ['account'],
        order: 30,
      },
      {
        href: `${accountPath}#account-newsletter`,
        label: 'subscription.nav.preferences',
        icon: 'mail',
        placement: ['avatar'],
        order: 20,
      },
    ])
  declareAccess(config, { collections: SUBSCRIPTION_ACCESS })
}
