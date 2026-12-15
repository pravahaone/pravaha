'use client'

import { useTimeZone, useTranslations } from 'next-intl'

import { useReaderZone } from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import { useLetterVerification } from '@pravahaone/payload-donation/client/react'
import { getDonationTimezone } from '@pravahaone/payload-donation/lib'
import { Section } from '@pravahaone/ui/components/layout/section'

/**
 * The public verification page for the code printed on a receipt or an
 * annual letter. Whoever holds a letter, signed in or not, reads the
 * server's answer inside the organization's own site, which is what shows
 * the answer is the organization's. The endpoint verifies the code again
 * and returns only what the letter already shows.
 */
export const VerifyClient = ({ code }: { code: string }) => {
  const t = useTranslations('donation.verify')
  const format = useSiteFormatter()
  const timeZone = useReaderZone(useTimeZone())
  // An answer that could not be read is no verification.
  const verification = useLetterVerification(code)
  const result: (Record<string, unknown> & { valid: boolean }) | undefined =
    verification.isError ? { valid: false } : verification.data

  if (result === undefined) {
    return (
      <Section as="div" innerClassName="mx-auto max-w-md text-center">
        <p className="text-sm opacity-70">{t('checking')}</p>
      </Section>
    )
  }

  // Issued by the organization, and since refunded or disputed: no forgery.
  if (result.withdrawn) {
    return (
      <Section as="div" innerClassName="mx-auto max-w-md text-center">
        <h1 className="text-xl font-semibold">{t('withdrawnTitle')}</h1>
        <p className="mt-3 text-sm opacity-70">
          {t('withdrawnBody', { name: String(result.legalName) })}
        </p>
      </Section>
    )
  }

  if (!result.valid) {
    return (
      <Section as="div" innerClassName="mx-auto max-w-md text-center">
        <h1 className="text-xl font-semibold text-red-600">
          {t('invalidTitle')}
        </h1>
        <p className="mt-3 text-sm opacity-70">{t('invalidBody')}</p>
      </Section>
    )
  }

  const legalName = typeof result.legalName === 'string' ? result.legalName : ''

  return (
    <Section as="div" innerClassName="mx-auto max-w-md text-center">
      <h1 className="text-xl font-semibold text-green-600">
        {legalName ? t('verifiedFor', { name: legalName }) : t('verified')}
      </h1>

      {result.type === 'donation' ? (
        <dl className="mt-6 flex flex-col gap-3 text-start">
          <div>
            <dt className="text-sm opacity-70">{t('donor')}</dt>
            <dd className="text-base font-medium">
              {String(result.donorName)}
            </dd>
          </div>
          <div>
            <dt className="text-sm opacity-70">{t('amount')}</dt>
            <dd className="text-base font-medium">{String(result.amount)}</dd>
          </div>
          <div>
            <dt className="text-sm opacity-70">{t('date')}</dt>
            <dd className="text-base font-medium">
              {format.dateTime(new Date(String(result.date)), {
                dateStyle: 'long',
                timeZone: getDonationTimezone(
                  { timezone: result.timezone as null | string },
                  timeZone,
                ),
              })}
            </dd>
          </div>
        </dl>
      ) : null}

      {result.type === 'annual' ? (
        <dl className="mt-6 flex flex-col gap-3 text-start">
          <div>
            <dt className="text-sm opacity-70">{t('donor')}</dt>
            <dd className="text-base font-medium">
              {String(result.donorName)}
            </dd>
          </div>
          <div>
            <dt className="text-sm opacity-70">{t('year')}</dt>
            <dd className="text-base font-medium">{String(result.year)}</dd>
          </div>
          <div>
            <dt className="text-sm opacity-70">{t('donations')}</dt>
            <dd className="text-base font-medium">
              {String(result.donationCount)}
            </dd>
          </div>
          <div>
            <dt className="text-sm opacity-70">{t('total')}</dt>
            <dd className="text-base font-medium">
              {Array.isArray(result.totals)
                ? (result.totals as Array<{ amount: string; currency: string }>)
                    .map(
                      (total) =>
                        `${total.amount} (${total.currency.toUpperCase()})`,
                    )
                    .join(', ')
                : null}
            </dd>
          </div>
        </dl>
      ) : null}

      <p className="mt-8 text-xs opacity-70">{t('note')}</p>
    </Section>
  )
}
