import { locale as routeLocale } from 'next/root-params'
import { getRequestConfig } from 'next-intl/server'

import { deepMerge } from '@pravahaone/core/fields'
import { getContentMessages } from '@pravahaone/payload-content/messages'
import { getDonationMessages } from '@pravahaone/payload-donation/messages'
import { getLocationMessages } from '@pravahaone/payload-location/messages'
import { getPaymentMessages } from '@pravahaone/payload-payment/messages'
import { getProfileMessages } from '@pravahaone/payload-profile/messages'
import { getPublicationMessages } from '@pravahaone/payload-publication/messages'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import { getStoreMessages } from '@pravahaone/payload-store/messages'
import { getSubscriptionMessages } from '@pravahaone/payload-subscription/messages'

import { parseLocale } from '@/i18n/locales'
import { siteMessages } from '@/i18n/site-messages'
import pravahaConfig from '@/pravaha.config'

/**
 * next-intl's per-request configuration: the locale, its messages and the
 * site's time zone (`site.timezone`), which a view reads (`useTimeZone`,
 * `getTimeZone`) for a time with no place of its own, so the server and the
 * browser format it alike.
 *
 * The locale is the one a call names (`getTranslations({ locale })`), else
 * the `[locale]` segment, read from `next/root-params`. A route handler or a
 * server action cannot read that segment, so there a call must name its
 * locale.
 */
export default getRequestConfig(async ({ locale: named }) => {
  const locale = parseLocale(named ?? (await routeLocale()))

  // Each module ships its own namespace; the site's own strings are
  // merged last, so they win on a clash.
  const modules = await Promise.all([
    getContentMessages(locale),
    getDonationMessages(locale),
    getLocationMessages(locale),
    getPaymentMessages(locale),
    getProfileMessages(locale),
    getPublicationMessages(locale),
    getReservationMessages(locale),
    getStoreMessages(locale),
    getSubscriptionMessages(locale),
  ])
  const own = (await siteMessages[locale]?.())?.default ?? {}
  const messages = [...modules, own].reduce<object>(
    (merged, namespace) => deepMerge(merged, namespace),
    {},
  )

  return { locale, messages, timeZone: pravahaConfig.site.timezone }
})
