import type { Block, Config } from 'payload'

import {
  registerAfterPlugins,
  registerBlocks,
} from '@pravahaone/payload-content/registries'
import {
  ISSUES_SLUG,
  SUBSCRIBERS_SLUG,
  SUBSCRIPTION_PATHS,
  SUPPRESSIONS_SLUG,
  getSubscriptionOptions,
} from '@pravahaone/payload-subscription/options'
import { SUBSCRIPTION_PERMISSIONS } from '@pravahaone/payload-subscription/roles'

import {
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import { describeSubscription } from '../../env/subscription'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry } from '../registry'
import { registerAccountNav, reservePaths } from '../routes'
import {
  createCapabilityDeclaration,
  declareAccess,
  type AccessDeclarations,
} from './declare-access'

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
  description: buildStaticLabel(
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

/**
 * Both read who receives mail, so both ask for two-step verification (the
 * default).
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: buildStaticLabel(
      (file) => file.core['subscription.roles.administrator.label'],
    ),
    description: buildStaticLabel(
      (file) => file.core['subscription.roles.administrator.description'],
    ),
    grants: [PANEL_CAPABILITY, READ_ISSUES, MANAGE_SUBSCRIBERS, RESEND_ISSUES],
  },
  {
    key: 'list-manager',
    label: buildStaticLabel(
      (file) => file.core['subscription.roles.list-manager.label'],
    ),
    description: buildStaticLabel(
      (file) => file.core['subscription.roles.list-manager.description'],
    ),
    enabled: false,
    grants: [PANEL_CAPABILITY, READ_ISSUES, MANAGE_SUBSCRIBERS],
  },
]

const LISTS_STAFF_ACCESS = {
  create: createCapabilityDeclaration(MANAGE_SUBSCRIBERS),
  delete: createCapabilityDeclaration(MANAGE_SUBSCRIBERS),
  read: createCapabilityDeclaration(MANAGE_SUBSCRIBERS),
  update: createCapabilityDeclaration(MANAGE_SUBSCRIBERS),
}

/** What each of its collections asks, by operation, as the audit reads it. */
const SUBSCRIPTION_ACCESS: AccessDeclarations = {
  [ISSUES_SLUG]: {
    create: createCapabilityDeclaration(MANAGE_ISSUE_RECORDS),
    delete: createCapabilityDeclaration(MANAGE_ISSUE_RECORDS),
    read: createCapabilityDeclaration(READ_ISSUES),
    update: createCapabilityDeclaration(MANAGE_ISSUE_RECORDS),
  },
  [SUBSCRIBERS_SLUG]: LISTS_STAFF_ACCESS,
  [SUPPRESSIONS_SLUG]: {
    ...LISTS_STAFF_ACCESS,
    delete: createCapabilityDeclaration(REMOVE_SUPPRESSIONS),
    update: createCapabilityDeclaration(REMOVE_SUPPRESSIONS),
  },
}

const CONTENT_PLUGIN_SLUG = '@pravahaone/payload-content'

/**
 * The `newsletterSignup` block, for an editor to place on a page: the site
 * draws the signup form where it stands.
 */
const newsletterSignupBlock: Block = {
  slug: 'newsletterSignup',
  interfaceName: 'NewsletterSignupBlock',
  labels: {
    plural: createTranslatedLabel('core:subscription.newsletterSignups'),
    singular: createTranslatedLabel('core:subscription.newsletterSignup'),
  },
  fields: [],
}

/**
 * Registers what the platform knows of the subscription module and, where the
 * site runs content, its signup form as a block of the page builder;
 * `pravaha()` calls it where the plugin is installed. A disabled plugin sends
 * no newsletter, so the policy's feature reads off; its webhook stays, and so
 * does its report. The block stays too, since its tables do.
 */
export const registerSubscription = (
  config: Config,
  plugins: Record<string, unknown>,
  disabled: boolean,
): void => {
  requirePravahaRegistry(config).describers.push(describeSubscription)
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
        label: createTranslatedLabel('core:policy.newsletters'),
        on: () => !disabled,
      },
    },
  })
  if (!plugins[CONTENT_PLUGIN_SLUG]) return
  // Once every plugin has run, so an editor finds it after content's own.
  registerAfterPlugins(config, (closing) => {
    registerBlocks(closing, 'subscription', [
      { block: newsletterSignupBlock, sets: ['page'] },
    ])
  })
}

/**
 * Registers the subscription module's part once every plugin has run: its
 * paths and, unless the plugin is disabled, its navigation, which follow the
 * account page its options name, and its collections declared to the access
 * audit, each operation wrapped so the declaration is carried by a function
 * of the platform's. `pravaha()`'s closing plugin calls it before the survey.
 */
export const finalizeSubscription = (
  config: Config,
  disabled: boolean,
): void => {
  const { accountPath } = getSubscriptionOptions(config)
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
