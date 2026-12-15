import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import { renderToBuffer } from '@react-pdf/renderer'
import { describe, expect, it } from 'vitest'

import { DonationReceiptPdfDocument } from '../../src/donation/pdf/letter-document'
import { registerLetterFonts } from '../../src/donation/pdf/letter-fonts'

// A typeface with Latin Extended-A, from the starter's own dependencies.
const starter = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../apps/starter/package.json',
)
const GEIST = join(
  dirname(createRequire(starter).resolve('geist/font/sans')),
  'fonts/geist-sans/Geist-Regular.ttf',
)

/** A receipt for `donorName`, drawn in `family`. */
const receipt = (donorName: string, family?: string | string[]) =>
  renderToBuffer(
    DonationReceiptPdfDocument({
      code: 'ABCD-1234',
      donatedAtLabel: 'December 14, 2026',
      donation: { amount: 5000, currency: 'usd' },
      donorName,
      family,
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

/** The fonts a PDF names, and whether one is embedded as a TrueType file. */
const getFonts = (pdf: Buffer) => {
  const text = pdf.toString('latin1')
  return {
    embedded: /\/FontFile2/.test(text),
    names: [...text.matchAll(/\/BaseFont \/([^\s/]+)/g)].map(([, n]) => n!),
  }
}

/** The text the page draws with Helvetica, which encodes it byte for byte. */
const helveticaText = (pdf: Buffer) =>
  [...pdf.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)endstream/g)]
    .flatMap(([, body]) => {
      try {
        return [inflateSync(Buffer.from(body!, 'latin1')).toString('latin1')]
      } catch {
        return []
      }
    })
    .join('')

describe('a receipt for a donor whose name is outside Latin-1', () => {
  it("is drawn in the site's own font, embedded, where the site gives one", async () => {
    const pdf = await receipt(
      'Łukasz Śliwa',
      registerLetterFonts([{ family: 'Site Sans', src: GEIST }]),
    )
    const { embedded, names } = getFonts(pdf)
    expect(embedded).toBe(true)
    expect(names.some((name) => name.includes('Geist'))).toBe(true)
  })

  it('is drawn in Helvetica alone where the site gives none, as before', async () => {
    const pdf = await receipt('Łukasz Śliwa', registerLetterFonts([]))
    expect(getFonts(pdf)).toEqual({
      embedded: false,
      names: expect.arrayContaining(['Helvetica']),
    })
    // Helvetica has no Ł or Ś: the name prints as other letters.
    expect(helveticaText(pdf)).toContain('<41756b61737a')
  })
})
