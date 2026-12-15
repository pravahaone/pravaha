import type { Config } from 'payload'

import {
  INCOMING_PAYMENTS_SLUG,
  getMinutesBetweenRuns,
  PAYER_PAIRINGS_SLUG,
  PAYMENT_REPORTS_SLUG,
  getPaymentOptions,
} from '@pravahaone/payload-payment/options'
import { PAYMENT_PERMISSIONS } from '@pravahaone/payload-payment/roles'

import {
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import { describeStripe } from '../../env/payment'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry } from '../registry'
import { createCapabilityDeclaration, declareAccess } from './declare-access'

// What the platform knows of the payment plugin: its
// capabilities and the bookkeeper's role, deny-by-default access, what a privacy policy
// says of the bank feed, the processor's line of the boot report, and its
// collections' access as the audit reads it. The plugin tells the platform
// none of it.

const {
  managePaymentInstructions: MANAGE_PAYMENT_INSTRUCTIONS,
  reconcilePayments: RECONCILE_PAYMENTS,
} = PAYMENT_PERMISSIONS

// Declared under the module's own name: deny-by-default access asks who works in the
// module that owns a collection, and whoever may enter the panel works in
// `core`, which is not reason enough to pass deny-by-default access on the inbox.
const CAPABILITIES: readonly CapabilityDeclaration[] = [
  {
    key: RECONCILE_PAYMENTS,
    description: buildStaticLabel(
      (file) => file.core['payment.capabilities.reconcilePayments'],
    ),
  },
  {
    key: MANAGE_PAYMENT_INSTRUCTIONS,
    description: buildStaticLabel(
      (file) => file.core['payment.capabilities.managePaymentInstructions'],
    ),
  },
]

/** The bookkeeper: shipped and not offered, since most sites begin with the superuser working the inbox. */
const ROLES: readonly RoleInput[] = [
  {
    key: 'bookkeeper',
    label: buildStaticLabel(
      (file) => file.core['payment.roles.bookkeeper.label'],
    ),
    description: buildStaticLabel(
      (file) => file.core['payment.roles.bookkeeper.description'],
    ),
    enabled: false,
    grants: [PANEL_CAPABILITY, RECONCILE_PAYMENTS],
  },
]

const INBOX_STAFF_ACCESS = {
  create: createCapabilityDeclaration(RECONCILE_PAYMENTS),
  delete: createCapabilityDeclaration(RECONCILE_PAYMENTS),
  read: createCapabilityDeclaration(RECONCILE_PAYMENTS),
  update: createCapabilityDeclaration(RECONCILE_PAYMENTS),
}
const NOBODY = { kind: 'nobody' } as const

/**
 * Registers what the platform knows of payment; `pravaha()` calls it where
 * the plugin is installed. The policy's entries read the plugin's options
 * when the policy is read.
 */
export const registerPayment = (config: Config): void => {
  registerCapabilities(config, 'payment', CAPABILITIES)
  registerRoles(config, 'payment', ROLES)
  // The inbox is staff's, a member reads the payments they reported.
  registerDefaultAccess(config, 'payment', {
    collections: {
      [INCOMING_PAYMENTS_SLUG]: 'staff',
      [PAYER_PAIRINGS_SLUG]: 'staff',
      [PAYMENT_REPORTS_SLUG]: 'account-owned',
    },
  })
  registerPolicy(config, {
    features: {
      bankFeed: {
        label: createTranslatedLabel('core:policy.bankFeed'),
        on: (payload) => getPaymentOptions(payload).bank.feed !== undefined,
      },
      // Card payments on Stripe's own checkout page, which sets its cookies there.
      stripe: {
        coveredBy: ['privacy', 'cookies'],
        label: createTranslatedLabel('core:policy.stripe'),
        on: (payload) =>
          getPaymentOptions(payload).processors.some(
            ({ name }) => name === 'stripe',
          ),
      },
    },
    values: {
      bankFeedReadMinutes: {
        label: createTranslatedLabel('core:policy.bankFeedReadMinutes'),
        read: (payload) => {
          const { bank } = getPaymentOptions(payload)
          if (bank.feed === undefined) return null
          const minutes = getMinutesBetweenRuns(bank.schedule.read)
          return minutes === null ? null : String(minutes)
        },
      },
      // Without a feed, which a disabled plugin drops, nothing is flagged.
      unfoundZelleBusinessDays: {
        label: createTranslatedLabel('core:policy.unfoundZelleBusinessDays'),
        read: (payload) => {
          const { bank } = getPaymentOptions(payload)
          return bank.feed === undefined
            ? null
            : String(bank.unfoundAfterBusinessDays)
        },
      },
    },
  })
}

/**
 * Payment's part once every plugin has run: the processor's line of the
 * boot report, from the options the plugin resolved, and its collections
 * declared to the access audit. `pravaha()`'s closing plugin
 * calls it before the survey.
 */
export const finalizePayment = (config: Config): void => {
  requirePravahaRegistry(config).describers.push(
    describeStripe(getPaymentOptions(config)),
  )
  declareAccess(config, {
    collections: {
      [INCOMING_PAYMENTS_SLUG]: { ...INBOX_STAFF_ACCESS, create: NOBODY },
      [PAYER_PAIRINGS_SLUG]: INBOX_STAFF_ACCESS,
      [PAYMENT_REPORTS_SLUG]: {
        create: NOBODY,
        delete: NOBODY,
        read: { capabilities: [RECONCILE_PAYMENTS], kind: 'owner' },
        update: NOBODY,
      },
    },
  })
}
