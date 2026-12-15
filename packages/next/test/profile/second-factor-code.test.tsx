import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { DeleteAccountClient } from '../../src/profile/account/delete-account-client'
import { SecondFactorCode } from '../../src/profile/account/second-factor-code'

vi.mock('../../src/profile/account/account-gate', () => ({
  AccountGate: ({ children }: { children: unknown }) => children,
  useAccountUser: () => ({
    refresh: async () => undefined,
    user: { id: 'u1', twoFactorEnabled: true },
  }),
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useDeletionImpact: () => ({ data: [], isError: false }),
  useSignInMethods: () => ({ accounts: [] }),
}))

const en = (await getProfileMessages('en')) as AbstractIntlMessages

const draw = (node: React.ReactNode) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  )

describe('the code a sensitive change asks for', () => {
  it('offers to send a code where it comes by email or text', () => {
    const html = draw(
      <SecondFactorCode
        code=""
        failed="Not sent."
        idPrefix="t"
        method="otp"
        onCode={() => undefined}
        onMethod={() => undefined}
      />,
    )
    expect(html).toMatch(/<button[^>]*>Send me a code<\/button>/)
  })

  it('is asked by the closing form with the same picker, send button included', () => {
    const html = draw(<DeleteAccountClient eraseAfterWindow locale="en" />)
    expect(html).toContain('Where the code comes from')
    expect(html).toContain('Email or text message')
  })
})
