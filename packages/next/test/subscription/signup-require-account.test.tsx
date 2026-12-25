import type { ReactElement } from 'react'
import { expect, it, vi } from 'vitest'

import { getSubscriptionOptions } from '@pravahaone/payload-subscription/options'

import { NewsletterSignup } from '../../src/subscription/signup'

vi.mock('@pravahaone/payload-subscription/server', () => ({
  getSubscribableTags: async () => [{ slug: 'news', title: 'News' }],
}))

it.each([true, false])(
  "hands the form the plugin's requireAccount: %s",
  async (requireAccount) => {
    const payload = { config: { custom: {} } } as never
    const options = getSubscriptionOptions(payload)
    const config = {
      custom: { 'pravaha.subscription': { ...options, requireAccount } },
    }
    const form = (await NewsletterSignup({
      locale: 'en',
      payload: { config } as never,
    })) as ReactElement<{ requireAccount: boolean }>
    expect(form.props.requireAccount).toBe(requireAccount)
  },
)

it('draws nothing where the module is disabled, since no request is answered', async () => {
  const payload = { config: { custom: {} } } as never
  const config = {
    custom: {
      'pravaha.subscription': {
        ...getSubscriptionOptions(payload),
        disabled: true,
      },
    },
  }
  expect(
    await NewsletterSignup({ locale: 'en', payload: { config } as never }),
  ).toBeNull()
})
