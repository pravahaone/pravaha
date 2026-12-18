import { Suspense } from 'react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { DonateClient, VerifyClient } from '@pravahaone/next/donation'
import { getDonationOptions } from '@pravahaone/payload-donation'
import { getCheckoutState } from '@pravahaone/payload-donation/server'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import type { LayoutArgs, ViewArgs } from '../shared/args'
import {
  requireLocale,
  createMetadataGenerator,
  getReader,
} from '../shared/site'

/**
 * The donate page's chrome: its heading. It is a route of its own, not a
 * block on the editable donation page.
 */
export async function DonateLayout({ children, config, params }: LayoutArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'donation.pages' })

  return (
    <div className="container mx-auto max-w-xl py-16">
      <h1 className="mb-8 text-3xl font-semibold">{t('donate')}</h1>
      {children}
    </div>
  )
}

/** Returns the donate page's title, kept from crawlers. */
export const generateDonateMetadata = createMetadataGenerator(
  'donation.pages',
  'donate',
  {
    robots: { follow: false, index: false },
  },
)

/**
 * The form, behind a static shell: identity and form state resolve in the
 * browser, and only the plugin's currency and amounts come from the server.
 * `DonateClient` reads `?canceled=1`, so it sits in a Suspense boundary
 * Next asks of a prerendered page that does.
 */
export async function DonatePage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'donation.pages' })
  const { accountPath, currency, presetAmounts } = getDonationOptions(
    await config,
  )

  return (
    <Suspense fallback={<p className="text-sm opacity-70">{t('loading')}</p>}>
      <DonateClient
        accountPath={accountPath}
        currency={currency}
        locale={locale}
        presetAmounts={presetAmounts}
      />
    </Suspense>
  )
}

/**
 * Where Stripe's checkout comes back to, under the donate page's chrome. The
 * webhook alone writes the record, and later, so the page says only where
 * the money stands (a card's is in, a bank debit's takes days, and the
 * receipt follows it) and points a signed-in donor at their donations; a
 * guest has no account to go to.
 */
export async function DonateSuccessPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'donation.pages' })
  const { payload, user } = await getReader(config, locale)
  const sessionId = (await searchParams)?.session_id
  const state =
    typeof sessionId === 'string'
      ? await getCheckoutState(payload, sessionId)
      : undefined

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm opacity-70">
        {t(
          state === 'paid'
            ? 'thanksBody'
            : state === 'processing'
              ? 'thanksProcessing'
              : 'thanksUnknown',
        )}
      </p>
      <div>
        <Link
          className={buttonVariants()}
          href={`/${locale}${user ? getDonationOptions(await config).accountPath : ''}`}
        >
          {t(user ? 'toAccount' : 'toSite')}
        </Link>
      </div>
    </div>
  )
}

/** Returns the thanks page's title. */
export const generateDonateSuccessMetadata = createMetadataGenerator(
  'donation.pages',
  'thanksTitle',
)

/**
 * The page a letter's QR code opens: public, signed out, in the site's own
 * chrome, so a stranger checking a letter sees they are on the
 * organization's real site. The module's client checks the code.
 */
export async function DonationVerifyPage({
  params,
}: ViewArgs<{ code: string; locale: string }>) {
  return <VerifyClient code={(await params).code} />
}

/** Returns the check's title, never indexed. */
export const generateDonationVerifyMetadata = createMetadataGenerator(
  'donation.pages',
  'verifyTitle',
  { robots: { follow: false, index: false } },
)
