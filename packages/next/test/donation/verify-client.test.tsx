import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getDonationMessages } from '@pravahaone/payload-donation/messages'

import { VerifyClient } from '../../src/donation/verify-client'

const answer = vi.hoisted(() => ({ data: {} as Record<string, unknown> }))

vi.mock('@pravahaone/core/react', () => ({
  useReaderZone: (zone: string) => zone,
}))
vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useLetterVerification: () => ({ data: answer.data, isError: false }),
}))

const en = (await getDonationMessages('en')) as AbstractIntlMessages

/** The page as it reads for what the endpoint answered. */
const draw = (data: Record<string, unknown>): string => {
  answer.data = data
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <VerifyClient code="a-code" />
    </NextIntlClientProvider>,
  )
}

describe('the page that verifies a printed code', () => {
  it('says a receipt whose donation no longer stands was issued and withdrawn, and shows nothing of the donation', () => {
    const page = draw({
      legalName: 'Example Organization',
      type: 'donation',
      valid: false,
      withdrawn: true,
    })
    expect(page).toContain('Genuine receipt, since withdrawn')
    expect(page).toContain(
      'This receipt was issued by Example Organization and has since been withdrawn. If it is your receipt, you can ask Example Organization for a current one.',
    )
    expect(page).not.toContain('Not a valid code')
    expect(page).not.toContain('<dl')
  })

  it('keeps a code nobody issued as not valid', () => {
    const page = draw({ valid: false })
    expect(page).toContain('Not a valid code')
    expect(page).not.toContain('withdrawn')
  })
})
