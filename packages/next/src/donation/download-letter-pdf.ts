'use client'

import type { ReactElement } from 'react'
import { pdf } from '@react-pdf/renderer'
import QRCode from 'qrcode'

import {
  fetchLetterCode,
  fetchLetterLogo,
  fetchSignatureStamp,
  type LetterRequest,
} from '@pravahaone/payload-donation/api'
import { buildDonationPath } from '@pravahaone/payload-donation/lib'

import {
  AnnualLetterPdfDocument,
  DonationReceiptPdfDocument,
  type DonationReceiptPdfProps,
  type AnnualLetterDonationRow,
  type LetterLogo,
  type LetterOrg,
} from './pdf/letter-document'
import {
  getDrawnText,
  hasEveryGlyph,
  registerLetterFonts,
  type LetterFont,
} from './pdf/letter-fonts'

/**
 * Returns the letter's verification link as a QR code, a PNG data URL for
 * the PDF.
 */
const renderQrDataUrl = (value: string): Promise<string> =>
  QRCode.toDataURL(value, { errorCorrectionLevel: 'M', width: 256 })

// The logo is one asset per site, so it is fetched once per page
// session; the stamp and the code are per letter.
let cachedLogoAsset: Promise<LetterLogo | null> | undefined

const getLogoAsset = (): Promise<LetterLogo | null> => {
  cachedLogoAsset ??= fetchLetterLogo().catch(() => null)
  return cachedLogoAsset
}

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/**
 * Writes one warning to the browser's console when some character `letter`
 * draws is in none of `family`'s fonts, naming the letter by its `code`
 * alone so the warning holds nothing of what the letter says.
 */
const recordMissingGlyphs = async (
  letter: ReactElement,
  family: string | string[],
  kind: string,
  code: string,
): Promise<void> => {
  try {
    if (await hasEveryGlyph(family, getDrawnText(letter))) return
  } catch {
    // The letter is already downloaded: a failed check must not fail it.
    return
  }
  // eslint-disable-next-line no-console -- the browser has no Payload logger
  console.warn(
    `[donation] the ${kind} ${code} has characters that none of its fonts has; they print as other characters. List a font that has them in \`letter.fonts\`.`,
  )
}

const buildFooter = async (
  code: string,
  letter: LetterRequest,
  signatoryName: null | string,
  signatoryTitle: null | string,
  verifyLocale: string,
  siteUrl: string,
) => {
  // The verification page in the site's default language: a letter is
  // checked by whoever holds it, not only by the donor who chose a language.
  // At the site's own address, not the host the donor happened to open.
  const verifyUrl = `${siteUrl}${buildDonationPath(verifyLocale, `verify/${code}`)}`

  const [stampDataUrl, qrDataUrl] = await Promise.all([
    fetchSignatureStamp(letter).catch(() => null),
    renderQrDataUrl(verifyUrl).catch(() => null),
  ])

  return { qrDataUrl, signatoryName, signatoryTitle, stampDataUrl, verifyUrl }
}

/**
 * Builds a donation's receipt as a PDF in the donor's browser and downloads
 * it. The verification code, the signature stamp and the logo come from the
 * server; nothing is read from the page.
 */
export const downloadDonationReceiptPdf = async ({
  defaultLocale,
  fonts,
  donatedAtLabel,
  donation,
  donationId,
  donorName,
  filename,
  locale,
  methodLabel,
  org,
  signatoryName,
  signatoryTitle,
  siteUrl,
}: {
  /** The site's default locale, for the verification link. */
  defaultLocale: string
  /** The site's own typefaces (`letter.fonts`), before the built-in one. */
  fonts: readonly LetterFont[]
  donatedAtLabel: string
  donation: DonationReceiptPdfProps['donation']
  donationId: string
  donorName: string
  filename: string
  /** The letter's language in the site's country (`getFormattingLocale`). */
  locale: string
  methodLabel: string
  org: LetterOrg
  signatoryName: null | string
  signatoryTitle: null | string
  /** The site's origin (`getServerUrl`), for the verification link. */
  siteUrl: string
}): Promise<void> => {
  const identity: LetterRequest = { donationId, type: 'donation' }
  const [code, logo] = await Promise.all([
    fetchLetterCode(identity),
    getLogoAsset(),
  ])
  const footer = await buildFooter(
    code,
    identity,
    signatoryName,
    signatoryTitle,
    defaultLocale,
    siteUrl,
  )

  const family = registerLetterFonts(fonts)
  const letter = DonationReceiptPdfDocument({
    code,
    family,
    donatedAtLabel,
    donation,
    donorName,
    footer,
    locale,
    logo,
    methodLabel,
    org,
  })
  triggerDownload(await pdf(letter).toBlob(), filename)
  await recordMissingGlyphs(letter, family, 'receipt', code)
}

/**
 * Builds a year's annual letter for one legal entity as a PDF in the donor's
 * browser and downloads it. The verification code, the signature stamp and
 * the logo come from the server; nothing is read from the page.
 */
export const downloadAnnualLetterPdf = async ({
  defaultLocale,
  fonts,
  donorAddressLines,
  donorName,
  entityId,
  filename,
  generatedAtLabel,
  donations,
  locale,
  org,
  signatoryName,
  signatoryTitle,
  siteUrl,
  totals,
  year,
}: {
  /** The site's default locale, for the verification link. */
  defaultLocale: string
  /** The site's own typefaces (`letter.fonts`), before the built-in one. */
  fonts: readonly LetterFont[]
  donorAddressLines: string[]
  /** The legal entity the letter is from; `null` when none is on file. */
  entityId: null | string
  donorName: string
  filename: string
  generatedAtLabel: string
  donations: AnnualLetterDonationRow[]
  /** The letter's language in the site's country (`getFormattingLocale`). */
  locale: string
  org: LetterOrg
  signatoryName: null | string
  signatoryTitle: null | string
  /** The site's origin (`getServerUrl`), for the verification link. */
  siteUrl: string
  totals: Array<{ amount: number; currency: string }>
  year: number
}): Promise<void> => {
  const identity: LetterRequest = { entityId, type: 'annual', year }
  const [code, logo] = await Promise.all([
    fetchLetterCode(identity),
    getLogoAsset(),
  ])
  const footer = await buildFooter(
    code,
    identity,
    signatoryName,
    signatoryTitle,
    defaultLocale,
    siteUrl,
  )

  const family = registerLetterFonts(fonts)
  const letter = AnnualLetterPdfDocument({
    code,
    family,
    donorAddressLines,
    donorName,
    footer,
    generatedAtLabel,
    donations,
    locale,
    logo,
    org,
    totals,
    year,
  })
  triggerDownload(await pdf(letter).toBlob(), filename)
  await recordMissingGlyphs(letter, family, 'annual letter', code)
}
