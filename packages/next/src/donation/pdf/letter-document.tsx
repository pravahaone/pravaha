import { Document, Image, Page, Text, View } from '@react-pdf/renderer'

import { STAMP_HEIGHT, STAMP_WIDTH } from '@pravahaone/payload-donation/lib'
import { formatAmount } from '@pravahaone/payload-payment/lib'

import { tw } from './tailwind'

export type LetterLogo = {
  dataUrl: string
  height: number
  width: number
}

// The logo's height in the PDF header; its width follows from the image's
// own aspect ratio, since a site's logo may not be square.
const LOGO_RENDER_HEIGHT_PT = 28

// The stamp's height in the PDF; the width follows from it and
// `STAMP_WIDTH`/`STAMP_HEIGHT`, so the box keeps the stamp image's ratio.
const STAMP_RENDER_HEIGHT = 72
const STAMP_RENDER_WIDTH = Math.round(
  (STAMP_RENDER_HEIGHT * STAMP_WIDTH) / STAMP_HEIGHT,
)

export type LetterOrg = {
  /**
   * What the letter says of goods or services given in return, as the
   * legal entity words it: its own sentence, the 501(c)(3) one where that is
   * its status, or nothing.
   */
  acknowledgment?: null | string
  taxId?: null | string
  legalName: string
  mailingAddressLines: string[]
}

type LetterFooterData = {
  qrDataUrl: null | string
  signatoryName: null | string
  signatoryTitle: null | string
  stampDataUrl: null | string
  verifyUrl: string
}

const OrgHeaderBlock = ({
  logo,
  org,
}: {
  logo: null | LetterLogo
  org: LetterOrg
}) => (
  <View style={tw('mb-[16pt] flex-row items-center gap-[10pt]')}>
    {logo ? (
      <Image
        src={logo.dataUrl}
        style={tw(
          `h-[${LOGO_RENDER_HEIGHT_PT}pt] w-[${Math.round(
            (LOGO_RENDER_HEIGHT_PT * logo.width) / logo.height,
          )}pt] object-contain`,
        )}
      />
    ) : null}
    <View>
      <Text style={tw('text-[14pt] font-bold')}>{org.legalName}</Text>
      {org.mailingAddressLines.map((line) => (
        <Text key={line} style={tw('text-muted text-[9pt]')}>
          {line}
        </Text>
      ))}
      {org.taxId ? (
        <Text style={tw('text-muted text-[9pt]')}>Tax ID: {org.taxId}</Text>
      ) : null}
    </View>
  </View>
)

const LetterFooter = ({
  code,
  footer,
}: {
  code: string
  footer: LetterFooterData
}) => (
  <View
    style={tw(
      'items-center flex-row border-t border-hairline gap-[16pt] mt-[28pt] pt-[16pt]',
    )}
  >
    <View style={tw('grow')}>
      {footer.stampDataUrl ? (
        // The stamp image already carries the signatory's name and title and
        // this same code, drawn on the server.
        <Image
          src={footer.stampDataUrl}
          style={tw(
            `h-[${STAMP_RENDER_HEIGHT}pt] w-[${STAMP_RENDER_WIDTH}pt] object-contain`,
          )}
        />
      ) : (
        <>
          {footer.signatoryName ? (
            <Text style={tw('text-muted text-[9pt]')}>
              {footer.signatoryName}
            </Text>
          ) : null}
          {footer.signatoryTitle ? (
            <Text style={tw('text-muted text-[9pt]')}>
              {footer.signatoryTitle}
            </Text>
          ) : null}
        </>
      )}
      <Text style={tw('text-subtle text-[9pt] font-mono')}>
        Verification code: {code}
      </Text>
      <Text style={tw('text-muted text-[9pt]')}>
        Verify at {footer.verifyUrl}
      </Text>
    </View>
    {footer.qrDataUrl ? (
      <Image src={footer.qrDataUrl} style={tw('h-[64pt] w-[64pt]')} />
    ) : null}
  </View>
)

export type DonationReceiptPdfProps = {
  code: string
  /**
   * The families it is drawn in (`registerLetterFonts`); Helvetica when none.
   */
  family?: string | string[]
  donatedAtLabel: string
  donation: {
    amount: number
    coveredFee?: null | number
    currency: string
    /**
     * What came with the donation, and its estimated value, in the smallest
     * unit.
     */
    givenWith?: null | string
    givenWithValue?: null | number
  }
  donorName: string
  footer: LetterFooterData
  /**
   * The letter's language in the site's country (`getFormattingLocale`):
   * its dates and amounts, and the PDF's language.
   */
  locale: string
  logo: null | LetterLogo
  methodLabel: string
  org: LetterOrg
}

/**
 * The layout of a donation receipt, rendered in the donor's browser by
 * `@react-pdf/renderer`. Every value is a prop from what the caller read of
 * the API and what the server issued for the letter, never the page's DOM,
 * so nothing a page was edited to say reaches the document.
 *
 * The PDF carries no permission bits or encryption, which a reader
 * application enforces and which are easily removed: the verification code
 * and page in the footer are what make a letter official.
 */
export const DonationReceiptPdfDocument = ({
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
}: DonationReceiptPdfProps) => {
  const amountLabel = formatAmount(donation.amount, donation.currency, locale)

  return (
    <Document
      author={org.legalName}
      creator={org.legalName}
      language={locale}
      producer={org.legalName}
      subject={`Donation receipt for ${donorName}, ${donatedAtLabel}`}
      title={`Donation receipt: ${org.legalName}`}
    >
      <Page
        size="LETTER"
        style={[
          tw('p-[48pt] text-[11pt]'),
          { fontFamily: family ?? 'Helvetica' },
        ]}
      >
        <OrgHeaderBlock logo={logo} org={org} />
        <Text style={tw('text-[16pt] font-bold mb-[12pt]')}>
          Donation Receipt
        </Text>
        <Text>
          Dear {donorName}, thank you for your generous donation of{' '}
          {amountLabel} on {donatedAtLabel}. Your support makes our work
          possible.
        </Text>
        <View style={tw('mt-[16pt]')}>
          <Text style={tw('text-[10pt] py-[4pt]')}>Amount: {amountLabel}</Text>
          {donation.coveredFee ? (
            <Text style={tw('text-[10pt] py-[4pt]')}>
              Including{' '}
              {formatAmount(donation.coveredFee, donation.currency, locale)}{' '}
              toward processing fees
            </Text>
          ) : null}
          <Text style={tw('text-[10pt] py-[4pt]')}>Date: {donatedAtLabel}</Text>
          {donation.givenWith ? (
            <Text style={tw('text-[10pt] py-[4pt]')}>
              {donation.givenWithValue
                ? `Given with: ${donation.givenWith} (estimated value ${formatAmount(donation.givenWithValue, donation.currency, locale)}; its price is not part of this donation)`
                : `Given with: ${donation.givenWith} (its price is not part of this donation)`}
            </Text>
          ) : null}
          <Text style={tw('text-[10pt] py-[4pt]')}>Method: {methodLabel}</Text>
        </View>
        {org.acknowledgment ? (
          <Text style={tw('text-muted text-[9pt] mt-[10pt]')}>
            {org.acknowledgment}
          </Text>
        ) : null}
        <LetterFooter code={code} footer={footer} />
      </Page>
    </Document>
  )
}

export type AnnualLetterDonationRow = {
  amount: number
  currency: string
  dateLabel: string
  /**
   * The location the donation was for; a column only where some row has
   * one.
   */
  locationLabel?: string
  methodLabel: string
}

/**
 * Returns whether the table names each donation's location: only where some
 * row names one, which is a site with several locations (one legal entity's
 * letter may cover the donations of two of them).
 */
const namesLocations = (
  donations: readonly AnnualLetterDonationRow[],
): boolean => donations.some((donation) => Boolean(donation.locationLabel))

export type AnnualLetterPdfProps = {
  /**
   * The families it is drawn in (`registerLetterFonts`); Helvetica when none.
   */
  family?: string | string[]
  code: string
  donorAddressLines: string[]
  donorName: string
  footer: LetterFooterData
  generatedAtLabel: string
  donations: AnnualLetterDonationRow[]
  /**
   * The letter's language in the site's country (`getFormattingLocale`):
   * its dates and amounts, and the PDF's language.
   */
  locale: string
  logo: null | LetterLogo
  org: LetterOrg
  totals: Array<{ amount: number; currency: string }>
  year: number
}

/**
 * The layout of an annual tax-substantiation letter, built as
 * {@link DonationReceiptPdfDocument} is: in the donor's browser, from props
 * only, with the verification code and page in the footer.
 */
export const AnnualLetterPdfDocument = ({
  family,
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
}: AnnualLetterPdfProps) => (
  <Document
    author={org.legalName}
    creator={org.legalName}
    language={locale}
    producer={org.legalName}
    subject={`${year} annual donation summary for ${donorName}`}
    title={`${year} annual donation letter: ${org.legalName}`}
  >
    <Page
      size="LETTER"
      style={[
        tw('p-[48pt] text-[11pt]'),
        { fontFamily: family ?? 'Helvetica' },
      ]}
    >
      <OrgHeaderBlock logo={logo} org={org} />
      <Text style={tw('text-muted text-[9pt]')}>{generatedAtLabel}</Text>

      <View style={tw('mb-[12pt] mt-[12pt]')}>
        <Text>{donorName}</Text>
        {donorAddressLines.map((line) => (
          <Text key={line} style={tw('text-muted text-[9pt]')}>
            {line}
          </Text>
        ))}
      </View>

      <Text>Dear {donorName},</Text>
      <Text style={tw('mt-[8pt]')}>
        Thank you for your generous support during {year}. This letter serves as
        your official record of the contributions listed below, made during the
        calendar year noted above. Please retain it for your tax records.
      </Text>

      <View style={tw('mt-[16pt]')}>
        <View style={tw('flex-row border-b border-hairline')}>
          <Text
            style={tw(
              `border-b border-ink text-[9pt] font-bold pb-[4pt] ${namesLocations(donations) ? 'w-[25%]' : 'w-[35%]'}`,
            )}
          >
            Date
          </Text>
          <Text
            style={tw(
              `border-b border-ink text-[9pt] font-bold pb-[4pt] ${namesLocations(donations) ? 'w-[25%]' : 'w-[40%]'}`,
            )}
          >
            Method
          </Text>
          {namesLocations(donations) ? (
            <Text
              style={tw(
                'border-b border-ink text-[9pt] font-bold pb-[4pt] w-[30%]',
              )}
            >
              For
            </Text>
          ) : null}
          <Text
            style={tw(
              `border-b border-ink text-[9pt] font-bold pb-[4pt] text-right ${namesLocations(donations) ? 'w-[20%]' : 'w-[25%]'}`,
            )}
          >
            Amount
          </Text>
        </View>
        {donations.map((donation, index) => (
          <View key={index} style={tw('flex-row border-b border-hairline')}>
            <Text
              style={tw(
                `text-[10pt] py-[4pt] ${namesLocations(donations) ? 'w-[25%]' : 'w-[35%]'}`,
              )}
            >
              {donation.dateLabel}
            </Text>
            <Text
              style={tw(
                `text-[10pt] py-[4pt] ${namesLocations(donations) ? 'w-[25%]' : 'w-[40%]'}`,
              )}
            >
              {donation.methodLabel}
            </Text>
            {namesLocations(donations) ? (
              <Text style={tw('text-[10pt] py-[4pt] w-[30%]')}>
                {donation.locationLabel ?? ''}
              </Text>
            ) : null}
            <Text
              style={tw(
                `text-[10pt] py-[4pt] text-right ${namesLocations(donations) ? 'w-[20%]' : 'w-[25%]'}`,
              )}
            >
              {formatAmount(donation.amount, donation.currency, locale)}
            </Text>
          </View>
        ))}
      </View>

      <View style={tw('items-end mt-[10pt]')}>
        {totals.map((total) => (
          <Text
            key={total.currency}
            style={tw('text-[11pt] font-bold text-right')}
          >
            Total ({total.currency.toUpperCase()}):{' '}
            {formatAmount(total.amount, total.currency, locale)}
          </Text>
        ))}
      </View>

      {org.acknowledgment ? (
        <Text style={tw('text-muted text-[9pt] mt-[10pt]')}>
          {org.acknowledgment}
        </Text>
      ) : null}

      <LetterFooter code={code} footer={footer} />
    </Page>
  </Document>
)
