import type { Config } from 'payload'

import {
  INCOMING_PAYMENTS_SLUG,
  minutesBetweenRuns,
  PAYER_PAIRINGS_SLUG,
  PAYMENT_INSTRUCTIONS_SLUG,
  PAYMENT_REPORTS_SLUG,
  paymentOptions,
} from '@pravahaone/payload-payment/options'
import { PAYMENT_PERMISSIONS } from '@pravahaone/payload-payment/roles'

import {
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import { describeStripe } from '../../env/payment'
import { everyLanguage, tr } from '../../translations/labels'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { pravahaRegistry } from '../registry'
import { asks, declareAccess } from './declare-access'

// What the platform knows of the payment plugin: its
// capabilities and the bookkeeper's role, deny-by-default access, what a privacy policy
// says of the bank feed, the processor's line of the boot report, and its
// collections' and global's access as the audit reads it. The plugin tells
// the platform none of it.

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
    description: everyLanguage(
      (file) => file.core['payment.capabilities.reconcilePayments'],
    ),
  },
  {
    key: MANAGE_PAYMENT_INSTRUCTIONS,
    description: everyLanguage(
      (file) => file.core['payment.capabilities.managePaymentInstructions'],
    ),
  },
]

/** The bookkeeper: shipped and not offered, since most sites begin with the superuser working the inbox. */
const ROLES: readonly RoleInput[] = [
  {
    key: 'bookkeeper',
    label: everyLanguage((file) => file.core['payment.roles.bookkeeper.label']),
    description: everyLanguage(
      (file) => file.core['payment.roles.bookkeeper.description'],
    ),
    enabled: false,
    grants: [PANEL_CAPABILITY, RECONCILE_PAYMENTS],
  },
]

const WORKS_THE_INBOX = {
  create: asks(RECONCILE_PAYMENTS),
  delete: asks(RECONCILE_PAYMENTS),
  read: asks(RECONCILE_PAYMENTS),
  update: asks(RECONCILE_PAYMENTS),
}
const NOBODY = { kind: 'nobody' } as const

/**
 * Registers what the platform knows of payment; `pravaha()` calls it where
 * the plugin is installed. The policy's entries read the plugin's options
 * when the policy is read.
 */
export const withPayment = (config: Config): void => {
  registerCapabilities(config, 'payment', CAPABILITIES)
  registerRoles(config, 'payment', ROLES)
  // The inbox is staff's, a member reads the payments they reported, the
  // ways to pay are read by anyone.
  registerDefaultAccess(config, 'payment', {
    collections: {
      [INCOMING_PAYMENTS_SLUG]: 'staff',
      [PAYER_PAIRINGS_SLUG]: 'staff',
      [PAYMENT_REPORTS_SLUG]: 'account-owned',
    },
    globals: { [PAYMENT_INSTRUCTIONS_SLUG]: 'public-read' },
  })
  registerPolicy(config, {
    features: {
      bankFeed: {
        label: tr('core:policy.bankFeed'),
        on: (payload) => paymentOptions(payload).bank.feed !== undefined,
      },
      // Card payments on Stripe's own checkout page, which sets its cookies there.
      stripe: {
        coveredBy: ['privacy', 'cookies'],
        label: tr('core:policy.stripe'),
        on: (payload) =>
          paymentOptions(payload).processors.some(
            ({ name }) => name === 'stripe',
          ),
      },
    },
    values: {
      bankFeedReadMinutes: {
        label: tr('core:policy.bankFeedReadMinutes'),
        read: (payload) => {
          const { bank } = paymentOptions(payload)
          if (bank.feed === undefined) return null
          const minutes = minutesBetweenRuns(bank.schedule.read)
          return minutes === null ? null : String(minutes)
        },
      },
      // Without a feed, which a disabled plugin drops, nothing is flagged.
      unfoundZelleBusinessDays: {
        label: tr('core:policy.unfoundZelleBusinessDays'),
        read: (payload) => {
          const { bank } = paymentOptions(payload)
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
 * and global declared to the access audit. `pravaha()`'s closing plugin
 * calls it before the survey.
 */
export const closePayment = (config: Config): void => {
  pravahaRegistry(config).describers.push(
    describeStripe(paymentOptions(config)),
  )
  declareAccess(config, {
    collections: {
      [INCOMING_PAYMENTS_SLUG]: { ...WORKS_THE_INBOX, create: NOBODY },
      [PAYER_PAIRINGS_SLUG]: WORKS_THE_INBOX,
      [PAYMENT_REPORTS_SLUG]: {
        create: NOBODY,
        delete: NOBODY,
        read: { capabilities: [RECONCILE_PAYMENTS], kind: 'owner' },
        update: NOBODY,
      },
    },
    globals: {
      [PAYMENT_INSTRUCTIONS_SLUG]: {
        read: { kind: 'public' },
        update: asks(MANAGE_PAYMENT_INSTRUCTIONS),
      },
    },
  })
}
