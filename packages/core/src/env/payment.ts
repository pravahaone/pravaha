import type { ResolvedPaymentOptions } from '@pravahaone/payload-payment/options'

import type { ConfigDescriber, ConfigDomain, ConfigWarning } from './report'

/** The variables a Pravaha site keeps its processor's keys in, which the report names. */
const STRIPE_PUBLISHABLE_KEY_VAR = 'STRIPE_PUBLISHABLE_KEY'
const STRIPE_SECRET_KEY_VAR = 'STRIPE_SECRET_KEY'
const STRIPE_WEBHOOK_SECRET_VAR = 'STRIPE_WEBHOOK_SECRET'

/**
 * The processor's domain of the boot-time report: presence only ("set" or
 * "not set"), never the material, as every secret-bearing domain does.
 * Webhook verification waits for a site with a public HTTPS URL, so
 * an adapter without a webhook secret is an expected state during that
 * window: a warning, not an error. Payments can be initiated but nothing
 * confirms them until both are set.
 */
export const describeStripe =
  ({ processors }: ResolvedPaymentOptions): ConfigDescriber =>
  (): ConfigDomain => {
    const stripe = processors.find(({ name }) => name === 'stripe')
    const warnings: ConfigWarning[] = []

    if (stripe && !stripe.webhookSecret) {
      warnings.push({
        envVar: STRIPE_WEBHOOK_SECRET_VAR,
        message:
          `a Stripe adapter is configured without a webhook secret - payments ` +
          `can be initiated but the webhook that confirms them cannot verify ` +
          `incoming events. Expected until a public HTTPS URL exists for the ` +
          `webhook; set both before relying on a real payment.`,
      })
    }

    if (stripe && !stripe.publishableKey) {
      warnings.push({
        envVar: STRIPE_PUBLISHABLE_KEY_VAR,
        message:
          `a Stripe adapter is configured without a publishable key - any ` +
          `client-side Stripe.js element will fail to mount. Set it before ` +
          `building a flow that collects a card in the page.`,
      })
    }

    const presence = (set: boolean) => ({
      source: set ? ('env' as const) : ('default' as const),
      value: set ? 'set' : 'not set',
    })

    return {
      domain: 'stripe payments',
      envPrefix: 'STRIPE_',
      knownEnvVars: [
        STRIPE_PUBLISHABLE_KEY_VAR,
        STRIPE_SECRET_KEY_VAR,
        STRIPE_WEBHOOK_SECRET_VAR,
      ],
      entries: [
        {
          envVar: STRIPE_PUBLISHABLE_KEY_VAR,
          name: 'publishable key',
          ...presence(Boolean(stripe?.publishableKey)),
        },
        {
          envVar: STRIPE_SECRET_KEY_VAR,
          name: 'secret key',
          ...presence(Boolean(stripe)),
        },
        {
          envVar: STRIPE_WEBHOOK_SECRET_VAR,
          name: 'webhook secret',
          ...presence(Boolean(stripe?.webhookSecret)),
          note: stripe?.webhookSecret
            ? undefined
            : 'webhook verification will fail',
        },
        {
          name: 'API version',
          note: 'the version the webhook endpoint is created on',
          source: 'default',
          value: stripe?.apiVersion ?? 'not set',
        },
      ],
      warnings,
    }
  }
