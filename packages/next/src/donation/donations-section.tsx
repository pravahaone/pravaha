'use client'

import { useMutation } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { useLocale, useTimeZone, useTranslations } from 'next-intl'

import {
  formatPostalAddressLines,
  getFormattingLocale,
} from '@pravahaone/core/lib'
import { useReaderZone } from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { ReportedDonations } from '@pravahaone/next/payment'
import { useSite } from '@pravahaone/payload-content/client/react'
import type {
  DonationRow,
  LetterEntity,
} from '@pravahaone/payload-donation/api'
import {
  useDonations,
  useLetterIdentities,
  useSiteName,
} from '@pravahaone/payload-donation/client/react'
import {
  DONATION_DONATIONS_TARGET,
  getLetterDonor,
  getDonationYear,
  getDonationTimezone,
  isReceiptedByOrganization,
  getReceiptingEntityId,
  getNetAmount,
} from '@pravahaone/payload-donation/lib'
import { useOpenPaymentReports } from '@pravahaone/payload-payment/client/react'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'

import type { LetterFont } from './pdf/letter-fonts'

/**
 * Loads the letters' PDF code, with `@react-pdf/renderer`, at the first
 * download rather than with the page.
 */
const letterPdfs = () => import('./download-letter-pdf')

// ui-string: the letter is a tax document written in English, and what is passed to it matches it
const LETTER_METHOD_LABELS: Record<string, string> = {
  'bank-transfer': 'Bank transfer',
  card: 'Card',
  cash: 'Cash',
  check: 'Check',
  other: 'Other',
  paypal: 'PayPal',
  zelle: 'Zelle',
}

/** Returns a stored payment method's message key. */
const methodKey = (method: string): string =>
  method.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

/**
 * The signed-in member's own donations on the account page, by year, with
 * the receipt and the annual letter as PDFs built in the browser from the
 * donations already read. Only a completed donation counts toward a year
 * or gets a download, at what is left of it after a partial refund; a
 * refunded, disputed or failed one is listed with its status. Letters are
 * offered once `useLetterIdentities` has answered, since until then the
 * legal entity that received each donation is unknown.
 *
 * Donations reported by Zelle or check are listed too. Renders nothing when
 * there are neither donations nor open reports.
 */
export const DonationsSection = ({
  defaultLocale,
  letterFonts = [],
  siteUrl,
}: {
  /** The site's default locale, which the letters' verification links use. */
  defaultLocale: string
  /** The donation plugin's `letter.fonts`, which the letters are drawn in. */
  letterFonts?: readonly LetterFont[]
  /** The site's origin (`getServerUrl`), which the verification links use. */
  siteUrl: string
}) => {
  const t = useTranslations('donation.history')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  // The letters are written in English: their dates and amounts too.
  const letterLocale = getFormattingLocale('en', useSite().country)
  const locale = useLocale()
  const { user } = useCurrentUser()
  // A donation's day where it was made; the donor's clock for one that names
  // none, and for the letter's own date.
  const timeZone = useReaderZone(useTimeZone())
  // Read for the signed-in member alone: the donor filter needs a real id,
  // and for a staff member a read without it would return everyone's
  // donations. Most accounts have none; a failed read of an optional
  // section renders nothing rather than a banner on the account page.
  const { data: donations } = useDonations(user?.id)
  // A donation reported by Zelle or check has no record until the bank shows
  // it: those on their way are listed here too, and alone when there is
  // nothing else.
  const reported = useOpenPaymentReports({
    member: user?.id,
    target: DONATION_DONATIONS_TARGET,
  })
  const siteName = useSiteName().data || 'us'
  const { data: identities = null } = useLetterIdentities(user?.id)

  // One letter at a time, named by its key, preparing until it is saved.
  const download = useMutation({
    mutationFn: ({ make }: { key: string; make: () => Promise<void> }) =>
      make(),
  })
  const downloadingKey = download.isPending ? download.variables.key : null
  const downloadError = download.isError ? t('pdfFailed') : null

  const onTheWay = (
    <ReportedDonations
      locale={locale}
      member={user?.id}
      target={DONATION_DONATIONS_TARGET}
    />
  )
  if (!donations || donations.length === 0) {
    return reported?.length ? (
      <SettingsCard description={t('description')} title={t('title')}>
        {onTheWay}
      </SettingsCard>
    ) : null
  }

  /**
   * Returns the legal entity a location's donations go to, as the identities
   * read answered it.
   */
  const entityOfLocation = (location: unknown): null | string => {
    // The donations are read at depth 0: a location is its id.
    const place =
      typeof location === 'number' || typeof location === 'string'
        ? identities?.locations.find(
            (candidate) => candidate.id === String(location),
          )
        : undefined
    return place ? place.entity : (identities?.fallbackEntity ?? null)
  }
  /**
   * Returns the id of the legal entity that received a donation, by
   * `getReceiptingEntityId`, which the letter's code and its verification
   * count by.
   */
  const getEntityId = (donation: DonationRow): null | string =>
    getReceiptingEntityId(donation, entityOfLocation)
  const entityById = (id: null | string): LetterEntity | null =>
    identities?.entities.find((entity) => entity.id === id) ?? null
  /** Returns what a letter prints as its sender. */
  const buildLetterhead = (entity: LetterEntity | null) => ({
    org: {
      acknowledgment: entity?.acknowledgment ?? null,
      taxId: entity?.taxId,
      legalName: entity?.legalName || siteName,
      mailingAddressLines: entity?.mailingAddress
        ? formatPostalAddressLines(entity.mailingAddress)
        : [],
    },
    signatoryName: entity?.signatoryName ?? null,
    signatoryTitle: entity?.signatoryTitle ?? null,
  })
  const getLocationName = (donation: DonationRow): null | string =>
    identities && identities.locations.length > 1
      ? (identities.locations.find(
          (candidate) => candidate.id === String(donation.location ?? ''),
        )?.name ?? null)
      : null
  const { address: donorAddress, name: accountName } = getLetterDonor(user)
  const donorName = accountName || 'friend'

  const receiptPdf = async (donation: DonationRow) =>
    (await letterPdfs()).downloadDonationReceiptPdf({
      defaultLocale,
      fonts: letterFonts,
      siteUrl,
      locale: letterLocale,
      donatedAtLabel: new Intl.DateTimeFormat(letterLocale, {
        dateStyle: 'long',
        timeZone: getDonationTimezone(donation, timeZone),
      }).format(new Date(donation.donatedAt)),
      donation: {
        amount: getNetAmount(donation),
        coveredFee: donation.coveredFee,
        currency: donation.currency,
        givenWith: donation.givenWith,
        givenWithValue: donation.givenWithValue,
      },
      donationId: String(donation.id),
      donorName,
      filename: `donation-receipt-${donation.id}.pdf`,
      methodLabel: LETTER_METHOD_LABELS[donation.method] ?? donation.method,
      ...buildLetterhead(entityById(getEntityId(donation))),
    })

  const annualPdf = async (
    year: number,
    entityId: null | string,
    completedDonations: DonationRow[],
  ) => {
    const totalsByCurrency = new Map<string, number>()
    for (const donation of completedDonations) {
      totalsByCurrency.set(
        donation.currency,
        (totalsByCurrency.get(donation.currency) ?? 0) + getNetAmount(donation),
      )
    }

    await (
      await letterPdfs()
    ).downloadAnnualLetterPdf({
      defaultLocale,
      fonts: letterFonts,
      siteUrl,
      locale: letterLocale,
      donorAddressLines: donorAddress
        ? formatPostalAddressLines(donorAddress)
        : [],
      donorName: accountName || 'Donor',
      entityId,
      filename: `annual-donation-letter-${year}.pdf`,
      generatedAtLabel: new Intl.DateTimeFormat(letterLocale, {
        dateStyle: 'long',
        timeZone,
      }).format(new Date()),
      donations: completedDonations.map((donation) => ({
        amount: getNetAmount(donation),
        currency: donation.currency,
        dateLabel: new Intl.DateTimeFormat(letterLocale, {
          dateStyle: 'medium',
          timeZone: getDonationTimezone(donation, timeZone),
        }).format(new Date(donation.donatedAt)),
        // Which location each donation was for, where the site has several:
        // one entity's letter may cover the donations of two locations.
        locationLabel: getLocationName(donation) ?? undefined,
        methodLabel: LETTER_METHOD_LABELS[donation.method] ?? donation.method,
      })),
      ...buildLetterhead(entityById(entityId)),
      totals: [...totalsByCurrency.entries()].map(([currency, amount]) => ({
        amount,
        currency,
      })),
      year,
    })
  }

  const years = [
    ...new Set(donations.map((donation) => getDonationYear(donation))),
  ].sort((a, b) => b - a)

  return (
    <SettingsCard description={t('description')} title={t('title')}>
      {onTheWay}
      {downloadError ? (
        <p className="text-sm text-red-600" role="alert">
          {downloadError}
        </p>
      ) : null}

      {years.map((year) => {
        const ofTheYear = donations.filter(
          (donation) => getDonationYear(donation) === year,
        )
        const completedDonations = ofTheYear.filter(
          (donation) => donation.status === 'completed',
        )
        const totalsByCurrency = new Map<string, number>()
        for (const donation of completedDonations) {
          totalsByCurrency.set(
            donation.currency,
            (totalsByCurrency.get(donation.currency) ?? 0) +
              getNetAmount(donation),
          )
        }
        // One annual letter per legal entity that receipted a donation this
        // year: usually one, two for a donor who donated to
        // locations of two entities. A donation a giving platform or a
        // donor-advised fund receipts is in the year's total, which is what
        // the donor donated, and in no letter of ours.
        const receiptedDonations = identities
          ? completedDonations.filter(isReceiptedByOrganization)
          : []
        const letters = [
          ...new Set(
            receiptedDonations.map((donation) => getEntityId(donation)),
          ),
        ].map((entityId) => ({
          entityId,
          donations: receiptedDonations.filter(
            (donation) => getEntityId(donation) === entityId,
          ),
          key: `annual:${year}:${entityId ?? ''}`,
        }))

        return (
          <div className="flex flex-col gap-3" key={year}>
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-medium">{year}</h3>
              <div className="flex flex-col items-end gap-1">
                {letters.map((letter) => (
                  <button
                    className="flex items-center gap-1.5 text-sm underline opacity-70 hover:opacity-100 disabled:pointer-events-none disabled:opacity-40"
                    disabled={downloadingKey !== null}
                    key={letter.key}
                    onClick={() =>
                      download.mutate({
                        key: letter.key,
                        make: () =>
                          annualPdf(year, letter.entityId, letter.donations),
                      })
                    }
                    type="button"
                  >
                    <FileText className="size-4" />
                    {downloadingKey === letter.key
                      ? t('preparing')
                      : letters.length > 1
                        ? t('downloadLetterFrom', {
                            legalName:
                              entityById(letter.entityId)?.legalName ??
                              siteName,
                            year: String(year),
                          })
                        : t('downloadLetter', { year: String(year) })}
                  </button>
                ))}
              </div>
            </div>

            <ul className="flex flex-col gap-2">
              {ofTheYear.map((donation) => {
                const receiptKey = `donation:${donation.id}`

                return (
                  <li
                    className="flex items-center justify-between gap-4 text-sm"
                    key={donation.id}
                  >
                    <span className="opacity-70">
                      {format.dateTime(new Date(donation.donatedAt), {
                        dateStyle: 'medium',
                        timeZone: getDonationTimezone(donation, timeZone),
                      })}
                      {' · '}
                      {t.has(`methods.${methodKey(donation.method)}`)
                        ? t(`methods.${methodKey(donation.method)}`)
                        : donation.method}
                      {getLocationName(donation)
                        ? ` · ${getLocationName(donation)}`
                        : ''}
                      {donation.status !== 'completed'
                        ? ` · ${
                            t.has(`status.${donation.status}`)
                              ? t(`status.${donation.status}`)
                              : donation.status
                          }`
                        : donation.refundedAmount
                          ? ` · ${t('refundedPart', {
                              amount: formatAmount(
                                donation.refundedAmount,
                                donation.currency,
                                formatAs,
                              ),
                            })}`
                          : ''}
                    </span>

                    <span className="flex items-center gap-3">
                      <span className="font-medium">
                        {formatAmount(
                          donation.amount,
                          donation.currency,
                          formatAs,
                        )}
                      </span>
                      {donation.status === 'completed' &&
                      !isReceiptedByOrganization(donation) ? (
                        <span className="opacity-70">
                          {t('receiptedElsewhere', {
                            name:
                              donation.receiptedByName?.trim() ||
                              t(
                                donation.receiptedBy === 'donor-advised-fund'
                                  ? 'receipters.donorAdvisedFund'
                                  : 'receipters.givingPlatform',
                              ),
                          })}
                        </span>
                      ) : donation.status === 'completed' && identities ? (
                        <button
                          className="flex items-center gap-1.5 underline opacity-70 hover:opacity-100 disabled:pointer-events-none disabled:opacity-40"
                          disabled={downloadingKey !== null}
                          onClick={() =>
                            download.mutate({
                              key: receiptKey,
                              make: () => receiptPdf(donation),
                            })
                          }
                          type="button"
                        >
                          <FileText className="size-4" />
                          {downloadingKey === receiptKey
                            ? t('preparing')
                            : t('downloadReceipt')}
                        </button>
                      ) : null}
                    </span>
                  </li>
                )
              })}
            </ul>

            {totalsByCurrency.size > 0 ? (
              <p className="text-sm font-medium">
                {[...totalsByCurrency.entries()]
                  .map(([currency, amount]) =>
                    t('total', {
                      amount: formatAmount(amount, currency, formatAs),
                    }),
                  )
                  .join(' · ')}
              </p>
            ) : null}
          </div>
        )
      })}
    </SettingsCard>
  )
}
