import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  downloadAnnualLetterPdf,
  downloadDonationReceiptPdf,
} from '../../src/donation/download-letter-pdf'
import type { LetterFont } from '../../src/donation/pdf/letter-fonts'

vi.mock('@pravahaone/payload-donation/api', () => ({
  fetchLetterCode: async () => 'ABCD-1234',
  fetchLetterLogo: async () => null,
  fetchSignatureStamp: async () => null,
}))

// A typeface with Latin Extended-A, from the starter's own dependencies.
const starter = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../apps/starter/package.json',
)
const GEIST = join(
  dirname(createRequire(starter).resolve('geist/font/sans')),
  'fonts/geist-sans/Geist-Regular.ttf',
)
const SITE_FONT: LetterFont[] = [{ family: 'Site Sans', src: GEIST }]

const org = { legalName: 'Example Organization', mailingAddressLines: [] }

let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://example.org' } })
  vi.stubGlobal('document', {
    body: { appendChild: () => {} },
    createElement: () => ({ click: () => {}, remove: () => {} }),
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:letter')
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue()
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Downloads a receipt for `donorName`, drawn in `fonts`. */
const downloadReceipt = (
  donorName: string,
  fonts: LetterFont[],
  locale = 'en-US',
) =>
  downloadDonationReceiptPdf({
    defaultLocale: 'en',
    siteUrl: 'https://example.org',
    donatedAtLabel: 'December 14, 2026',
    donation: { amount: 123450, currency: 'eur' },
    donationId: '7',
    donorName,
    filename: 'donation-receipt-7.pdf',
    fonts,
    locale,
    methodLabel: 'Card',
    org,
    signatoryName: null,
    signatoryTitle: null,
  })

/** Downloads a 2026 letter for a donor who lives at `addressLine`. */
const downloadAnnualLetter = (addressLine: string, fonts: LetterFont[]) =>
  downloadAnnualLetterPdf({
    defaultLocale: 'en',
    siteUrl: 'https://example.org',
    donations: [
      {
        amount: 5000,
        currency: 'usd',
        dateLabel: 'Jun 1, 2026',
        methodLabel: 'Card',
      },
    ],
    donorAddressLines: [addressLine],
    donorName: 'A Donor',
    entityId: null,
    filename: 'annual-donation-letter-2026.pdf',
    fonts,
    generatedAtLabel: 'December 14, 2026',
    locale: 'en-US',
    org,
    signatoryName: null,
    signatoryTitle: null,
    totals: [{ amount: 5000, currency: 'usd' }],
    year: 2026,
  })

describe('the warning when a letter has characters its fonts lack', () => {
  it('is not logged for a name in the built-in set', async () => {
    // ’, ë, é and €, and the narrow space French amounts use, are all in it.
    await downloadReceipt('Zoë O’Brien-Côté', [], 'fr-FR')
    expect(warn).not.toHaveBeenCalled()
  })

  it('is logged once, naming the option and the code, for a name outside it', async () => {
    await downloadReceipt('Łukasz Śliwa', [])
    expect(warn).toHaveBeenCalledTimes(1)
    const [message, ...rest] = warn.mock.calls[0]!
    expect(rest).toEqual([])
    expect(message).toContain('`letter.fonts`')
    expect(message).toContain('ABCD-1234')
    expect(message).not.toMatch(/ukasz|liwa/i)
    expect(message).not.toMatch(/[^\x20-\x7e]/)
  })

  it("is not logged where the site's font has the name's letters", async () => {
    await downloadReceipt('Łukasz Śliwa', SITE_FONT)
    expect(warn).not.toHaveBeenCalled()
  })

  it("is logged once where neither the site's font nor Helvetica has a letter", async () => {
    // Geist has Latin, Greek and Cyrillic, but no Devanagari.
    await downloadReceipt('Łukasz अनंत', SITE_FONT)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toContain('ABCD-1234')
    expect(warn.mock.calls[0]![0]).not.toMatch(/[^\x20-\x7e]/)
  })

  it('is logged once for an annual letter whose address is outside the set', async () => {
    await downloadAnnualLetter('ul. Łódzka 5', [])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toContain('ABCD-1234')
    expect(warn.mock.calls[0]![0]).not.toMatch(/dzka/)
  })

  it("is not logged for that annual letter in the site's font", async () => {
    await downloadAnnualLetter('ul. Łódzka 5', SITE_FONT)
    expect(warn).not.toHaveBeenCalled()
  })
})
