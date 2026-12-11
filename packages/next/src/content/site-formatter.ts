import { createFormatter } from 'next-intl'
import { getTimeZone } from 'next-intl/server'

import { formattingLocale } from '@pravahaone/core/lib'

/**
 * next-intl's formatter for a server render, writing dates and numbers in
 * the page's language in the site's country (`formattingLocale`).
 * `getFormatter({ locale })` cannot: it reads the request config for that
 * locale, which names languages only.
 */
export const getSiteFormatter = async (
  locale: string,
  country?: null | string,
) =>
  createFormatter({
    locale: formattingLocale(locale, country),
    timeZone: await getTimeZone({ locale }),
  })

/** What `getSiteFormatter` and `useSiteFormatter` return. */
export type SiteFormatter = ReturnType<typeof createFormatter>
