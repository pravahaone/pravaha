import { isValidElement, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { DonationReceiptPdfDocument } from '../../src/donation/pdf/letter-document'

/** Every string the element tree holds, in order, joined. */
const getText = (node: ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(getText).join('')
  if (isValidElement<{ children?: ReactNode }>(node))
    return getText(node.props.children)
  return ''
}

/** The receipt for a $50 donation that came with `extra`. */
const receipt = (extra: { givenWith?: string; givenWithValue?: number }) =>
  getText(
    DonationReceiptPdfDocument({
      code: 'ABCD-1234',
      donatedAtLabel: 'December 14, 2026',
      donation: { amount: 5000, currency: 'usd', ...extra },
      donorName: 'Ana',
      footer: {
        qrDataUrl: null,
        signatoryName: null,
        signatoryTitle: null,
        stampDataUrl: null,
        verifyUrl: 'https://example.org/en/donate/verify/ABCD-1234',
      },
      locale: 'en-US',
      logo: null,
      methodLabel: 'Card',
      org: { legalName: 'Example Organization', mailingAddressLines: [] },
    }),
  )

describe('the downloaded receipt for a donation that came with something', () => {
  it('says what, and its estimated value, as the mailed receipt does', () => {
    expect(receipt({ givenWith: 'a mug', givenWithValue: 1500 })).toContain(
      'Given with: a mug (estimated value $15.00; its price is not part of this donation)',
    )
  })

  it('says what, where no value was entered', () => {
    expect(receipt({ givenWith: 'a mug' })).toContain(
      'Given with: a mug (its price is not part of this donation)',
    )
  })

  it('says nothing of it where nothing came with the donation', () => {
    expect(receipt({})).not.toContain('Given with')
  })
})
