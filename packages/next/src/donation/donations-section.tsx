'use client'

import { useMutation } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { useLocale, useTimeZone, useTranslations } from 'next-intl'

import { addressLines, formattingLocale } from '@pravahaone/core/lib'
import { useReaderZone } from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { ReportedGifts } from '@pravahaone/next/payment'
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
  giftYearOf,
  giftZoneOf,
  isOrganizationsOwn,
  receiptingEntityIdOf,
  standingAmountOf,
} from '@pravahaone/payload-donation/lib'
import { useOpenPaymentReports } from '@pravahaone/payload-payment/client/react'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'

import type { LetterFont } from './pdf/letter-fonts'

/** The letters' PDF module, with @react-pdf, loaded at the first download, not with the page. */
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

/** A stored payment method as its message key. */
const methodKey = (method: string): string =>
  method.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

/**
 * The donor's own donations on the account page: the ledger's rows for the
 * signed-in member, by year, with the receipt and the annual letter as
 * downloads. The PDFs are built here, in the browser, from the
 * rows already read: no print-styled page and no second read. The read
 * names the donor itself rather than leaning on the ledger's access:
 * whoever reads every donation would otherwise see, and total, everyone's.
 * Only a completed donation counts toward a year or gets a download, and
 * counts for what stands of it once a part was refunded; a refunded,
 * disputed or failed row is shown, labeled, so a donor who remembers
 * giving is not left wondering. A gift's letter and receipt are offered
 * once `useLetterIdentities` has answered: until then the page cannot tell
 * which legal entity received it. Renders nothing when there are no rows.
 */
export const DonationsSection = ({
  defaultLocale,
  letterFonts = [],
}: {
  /** The site's default locale: the language the letters' verification links use. */
  defaultLocale: string
  /** The donation plugin's `letter.fonts`, which the letters are drawn in. */
  letterFonts?: readonly LetterFont[]
}) => {
  const t = useTranslations('donation.history')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  // The letters are written in English: their dates and amounts too.
  const letterLocale = formattingLocale('en', useSite().country)
  const locale = useLocale()
  const { user } = useCurrentUser()
  // A gift's day where it was given; the donor's clock for one that names
  // none, and for the letter's own date.
  const timeZone = useReaderZone(useTimeZone())
  // Read for the signed-in member alone: the donor filter needs a real id,
  // and for a staff member a read without it would return everyone's
  // donations. Most accounts have none; a failed read of an optional
  // section renders nothing rather than a banner on the account page.
  const { data: donations } = useDonations(user?.id)
  // A gift reported by Zelle or check has no donation until the bank shows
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
    <ReportedGifts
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
   * Returns the legal entity a location's gifts go to, as the identities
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
   * `receiptingEntityIdOf`, which the letter's code and its verification
   * count by.
   */
  const entityIdOf = (donation: DonationRow): null | string =>
    receiptingEntityIdOf(donation, entityOfLocation)
  const entityById = (id: null | string): LetterEntity | null =>
    identities?.entities.find((entity) => entity.id === id) ?? null
  /** Returns what a letter prints as its sender. */
  const letterheadOf = (entity: LetterEntity | null) => ({
    org: {
      acknowledgment: entity?.acknowledgment ?? null,
      taxId: entity?.taxId,
      legalName: entity?.legalName || siteName,
      mailingAddressLines: entity?.mailingAddress
        ? addressLines(entity.mailingAddress)
        : [],
    },
    signatoryName: entity?.signatoryName ?? null,
    signatoryTitle: entity?.signatoryTitle ?? null,
  })
  const locationNameOf = (donation: DonationRow): null | string =>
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
      locale: letterLocale,
      donatedAtLabel: new Intl.DateTimeFormat(letterLocale, {
        dateStyle: 'long',
        timeZone: giftZoneOf(donation, timeZone),
      }).format(new Date(donation.donatedAt)),
      donation: {
        amount: standingAmountOf(donation),
        coveredFee: donation.coveredFee,
        currency: donation.currency,
        givenWith: donation.givenWith,
        givenWithValue: donation.givenWithValue,
      },
      donationId: String(donation.id),
      donorName,
      filename: `donation-receipt-${donation.id}.pdf`,
      methodLabel: LETTER_METHOD_LABELS[donation.method] ?? donation.method,
      ...letterheadOf(entityById(entityIdOf(donation))),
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
        (totalsByCurrency.get(donation.currency) ?? 0) +
          standingAmountOf(donation),
      )
    }

    await (
      await letterPdfs()
    ).downloadAnnualLetterPdf({
      defaultLocale,
      fonts: letterFonts,
      locale: letterLocale,
      donorAddressLines: donorAddress ? addressLines(donorAddress) : [],
      donorName: accountName || 'Donor',
      entityId,
      filename: `annual-donation-letter-${year}.pdf`,
      generatedAtLabel: new Intl.DateTimeFormat(letterLocale, {
        dateStyle: 'long',
        timeZone,
      }).format(new Date()),
      donations: completedDonations.map((donation) => ({
        amount: standingAmountOf(donation),
        currency: donation.currency,
        dateLabel: new Intl.DateTimeFormat(letterLocale, {
          dateStyle: 'medium',
          timeZone: giftZoneOf(donation, timeZone),
        }).format(new Date(donation.donatedAt)),
        // Which location each donation was for, where the site has several:
        // one entity's letter may cover the donations of two locations.
        locationLabel: locationNameOf(donation) ?? undefined,
        methodLabel: LETTER_METHOD_LABELS[donation.method] ?? donation.method,
      })),
      ...letterheadOf(entityById(entityId)),
      totals: [...totalsByCurrency.entries()].map(([currency, amount]) => ({
        amount,
        currency,
      })),
      year,
    })
  }

  const years = [
    ...new Set(donations.map((donation) => giftYearOf(donation))),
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
          (donation) => giftYearOf(donation) === year,
        )
        const completedDonations = ofTheYear.filter(
          (donation) => donation.status === 'completed',
        )
        const totalsByCurrency = new Map<string, number>()
        for (const donation of completedDonations) {
          totalsByCurrency.set(
            donation.currency,
            (totalsByCurrency.get(donation.currency) ?? 0) +
              standingAmountOf(donation),
          )
        }
        // One annual letter per legal entity that receipted a donation this
        // year: usually one, two for a donor who donated to
        // locations of two entities. A donation a giving platform or a
        // donor-advised fund receipts is in the year's total, which is what
        // the donor donated, and in no letter of ours.
        const receiptedDonations = identities
          ? completedDonations.filter(isOrganizationsOwn)
          : []
        const letters = [
          ...new Set(
            receiptedDonations.map((donation) => entityIdOf(donation)),
          ),
        ].map((entityId) => ({
          entityId,
          donations: receiptedDonations.filter(
            (donation) => entityIdOf(donation) === entityId,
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
                        timeZone: giftZoneOf(donation, timeZone),
                      })}
                      {' · '}
                      {t.has(`methods.${methodKey(donation.method)}`)
                        ? t(`methods.${methodKey(donation.method)}`)
                        : donation.method}
                      {locationNameOf(donation)
                        ? ` · ${locationNameOf(donation)}`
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
                      !isOrganizationsOwn(donation) ? (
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
