import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { AddEmailClient } from '../../src/profile/account/add-email-client'

const mutate = vi.fn()

vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useAddEmailPreview: () => ({
    data: {
      ok: true,
      result: {
        email: 'pat@example.test',
        requester: 's•••@example.test',
      },
    },
    isPending: false,
  }),
  useEmailLink: () => ({
    data: undefined,
    isIdle: true,
    isPending: false,
    mutate,
  }),
}))

const en = (await getProfileMessages('en')) as AbstractIntlMessages

describe('the page a link to add an address opens', () => {
  it('says who asked and what confirming does, and waits for the button', () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <AddEmailClient locale="en" token="t1" />
      </NextIntlClientProvider>,
    )

    expect(html).toContain(
      'The account s•••@example.test asked to add pat@example.test as one of its addresses.',
    )
    expect(html).toContain('becomes a way to sign in to that account')
    expect(html).toContain(
      'Earlier donations, registrations and orders made with this address will appear in that account.',
    )
    expect(html).toContain('do nothing')
    expect(html).toMatch(/<button[^>]*>Yes, add this address<\/button>/)
    expect(mutate).not.toHaveBeenCalled()
  })
})
