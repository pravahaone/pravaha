import { locale as routeLocale } from 'next/root-params'
import { getRequestConfig } from 'next-intl/server'

import { deepMerge } from '@pravahaone/core/fields'
import { contentMessages } from '@pravahaone/payload-content/messages'
import { donationMessages } from '@pravahaone/payload-donation/messages'
import { locationMessages } from '@pravahaone/payload-location/messages'
import { paymentMessages } from '@pravahaone/payload-payment/messages'
import { profileMessages } from '@pravahaone/payload-profile/messages'
import { publicationMessages } from '@pravahaone/payload-publication/messages'
import { reservationMessages } from '@pravahaone/payload-reservation/messages'
import { storeMessages } from '@pravahaone/payload-store/messages'
import { subscriptionMessages } from '@pravahaone/payload-subscription/messages'

import { localeOf } from '@/i18n/locales'
import { siteMessages } from '@/i18n/site-messages'
import pravahaConfig from '@/pravaha.config'

/**
 * next-intl's per-request configuration: the locale, its messages and the
 * site's zone (`site.timeZone`), which a view reads (`useTimeZone`,
 * `getTimeZone`) for a time whose place is not in hand, so the server and
 * the browser write it on the same clock. The site routes locales with its
 * own proxy (`src/proxy.ts`), which hands next-intl's middleware only a
 * path without a locale to prefix, so the locale is the one a call names
 * (`getTranslations({ locale })`), else the `[locale]` segment above the
 * root layout, read from `next/root-params`, which a route handler or a
 * server action cannot read: there a call names its locale.
 */
export default getRequestConfig(async ({ locale: named }) => {
  const locale = localeOf(named ?? (await routeLocale()))

  // Each module ships its own namespace; the site's own strings are
  // merged last, so they win on a clash.
  const modules = await Promise.all([
    contentMessages(locale),
    donationMessages(locale),
    locationMessages(locale),
    paymentMessages(locale),
    profileMessages(locale),
    publicationMessages(locale),
    reservationMessages(locale),
    storeMessages(locale),
    subscriptionMessages(locale),
  ])
  const own = (await siteMessages[locale]?.())?.default ?? {}
  const messages = [...modules, own].reduce<object>(
    (merged, namespace) => deepMerge(merged, namespace),
    {},
  )

  return { locale, messages, timeZone: pravahaConfig.site.timeZone }
})
