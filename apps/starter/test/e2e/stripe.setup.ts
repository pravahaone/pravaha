import { expect, test as setup } from '@playwright/test'

import { stripeClient } from './fixtures/stripe'

/**
 * Before the Stripe specs: the sandbox offers what they pay with. They pay
 * a session with Stripe's test bank account, which a sandbox refuses unless
 * ACH Direct Debit is on in its default payment method configuration; the
 * refusal from inside a spec names the method type, not the switch.
 */
setup('the Stripe sandbox offers ACH Direct Debit', async () => {
  const { data } = await stripeClient().paymentMethodConfigurations.list({
    limit: 100,
  })
  const offered = data.find((configuration) => configuration.is_default)
  expect(
    offered?.us_bank_account?.available,
    "ACH Direct Debit is off in this Stripe sandbox's payment methods: turn it on in the Dashboard (Settings, Payments, Payment methods), or run `pnpm starter stripe:sandbox` with the sandbox's secret key.",
  ).toBe(true)
})
