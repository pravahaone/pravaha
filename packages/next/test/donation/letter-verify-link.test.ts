import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The QR code on a tax receipt points at the site's own address, not at
 * whatever host the donor happened to have open (a preview, staging or alias
 * host).
 */

const drawn = vi.hoisted(() => ({ values: [] as string[] }))

vi.mock('qrcode', () => ({
  default: {
    toDataURL: async (value: string) => {
      drawn.values.push(value)
      return 'data:image/png;base64,'
    },
  },
}))
vi.mock('@pravahaone/payload-donation/api', () => ({
  fetchLetterCode: async () => 'ABCD-1234',
  fetchLetterLogo: async () => null,
  fetchSignatureStamp: async () => null,
}))

const { downloadDonationReceiptPdf } =
  await import('../../src/donation/download-letter-pdf')

const PREVIEW_HOST = 'https://my-branch-preview.vercel.app'

beforeEach(() => {
  drawn.values.length = 0
  vi.stubGlobal('window', { location: { origin: PREVIEW_HOST } })
  vi.stubGlobal('document', {
    body: { appendChild: () => {} },
    createElement: () => ({ click: () => {}, remove: () => {} }),
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:letter')
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the QR code on a receipt', () => {
  it('does not carry the host the donor had open', async () => {
    await downloadDonationReceiptPdf({
      defaultLocale: 'en',
      donatedAtLabel: 'December 14, 2026',
      donation: { amount: 5000, currency: 'usd' },
      donationId: '7',
      donorName: 'A Donor',
      filename: 'donation-receipt-7.pdf',
      fonts: [],
      locale: 'en-US',
      methodLabel: 'Card',
      org: { legalName: 'Example Organization', mailingAddressLines: [] },
      signatoryName: null,
      signatoryTitle: null,
      siteUrl: 'https://example.org',
    })
    // Control: a QR code was drawn at all.
    expect(drawn.values, 'QR values drawn').toHaveLength(1)
    const [qr] = drawn.values
    expect
      .soft(
        qr!.startsWith(PREVIEW_HOST),
        `QR on the receipt points at "${qr}", the browser's own host`,
      )
      .toBe(false)
    expect(qr).toBe('https://example.org/en/donation/verify/ABCD-1234')
  })
})
