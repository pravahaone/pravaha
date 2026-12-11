'use client'

import { pdf } from '@react-pdf/renderer'
import QRCode from 'qrcode'

import {
  letterCode,
  letterLogo,
  signatureStamp,
  type LetterRequest,
} from '@pravahaone/payload-donation/api'
import { donationPath } from '@pravahaone/payload-donation/lib'

import {
  AnnualLetterPdfDocument,
  DonationReceiptPdfDocument,
  type AnnualLetterDonationRow,
  type LetterLogo,
  type LetterOrg,
} from './pdf/letter-document'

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
  cachedLogoAsset ??= letterLogo().catch(() => null)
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

const buildFooter = async (
  code: string,
  letter: LetterRequest,
  signatoryName: null | string,
  signatoryTitle: null | string,
  verifyLocale: string,
) => {
  // The verification page in the site's default language: a letter is
  // checked by whoever holds it, not only by the donor who chose a language.
  const verifyUrl = `${window.location.origin}${donationPath(verifyLocale, `verify/${code}`)}`

  const [stampDataUrl, qrDataUrl] = await Promise.all([
    signatureStamp(letter).catch(() => null),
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
}: {
  /** The site's default locale, for the verification link. */
  defaultLocale: string
  donatedAtLabel: string
  donation: { amount: number; coveredFee?: null | number; currency: string }
  donationId: string
  donorName: string
  filename: string
  /** The letter's language in the site's country (`formattingLocale`). */
  locale: string
  methodLabel: string
  org: LetterOrg
  signatoryName: null | string
  signatoryTitle: null | string
}): Promise<void> => {
  const identity: LetterRequest = { donationId, type: 'donation' }
  const [code, logo] = await Promise.all([letterCode(identity), getLogoAsset()])
  const footer = await buildFooter(
    code,
    identity,
    signatoryName,
    signatoryTitle,
    defaultLocale,
  )

  const blob = await pdf(
    DonationReceiptPdfDocument({
      code,
      donatedAtLabel,
      donation,
      donorName,
      footer,
      locale,
      logo,
      methodLabel,
      org,
    }),
  ).toBlob()

  triggerDownload(blob, filename)
}

/**
 * Builds a year's annual letter for one legal entity as a PDF in the donor's
 * browser and downloads it. The verification code, the signature stamp and
 * the logo come from the server; nothing is read from the page.
 */
export const downloadAnnualLetterPdf = async ({
  defaultLocale,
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
  totals,
  year,
}: {
  /** The site's default locale, for the verification link. */
  defaultLocale: string
  donorAddressLines: string[]
  /** The legal entity the letter is from; `null` when none is on file. */
  entityId: null | string
  donorName: string
  filename: string
  generatedAtLabel: string
  donations: AnnualLetterDonationRow[]
  /** The letter's language in the site's country (`formattingLocale`). */
  locale: string
  org: LetterOrg
  signatoryName: null | string
  signatoryTitle: null | string
  totals: Array<{ amount: number; currency: string }>
  year: number
}): Promise<void> => {
  const identity: LetterRequest = { entityId, type: 'annual', year }
  const [code, logo] = await Promise.all([letterCode(identity), getLogoAsset()])
  const footer = await buildFooter(
    code,
    identity,
    signatoryName,
    signatoryTitle,
    defaultLocale,
  )

  const blob = await pdf(
    AnnualLetterPdfDocument({
      code,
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
    }),
  ).toBlob()

  triggerDownload(blob, filename)
}
