'use client'

import { useMemo } from 'react'
import { createFormatter, useLocale, useTimeZone } from 'next-intl'

import { getFormattingLocale } from '@pravahaone/core/lib'
import { useSite } from '@pravahaone/payload-content/client/react'

/**
 * Returns the locale amounts are written in: the page's language in the
 * site's country.
 */
export const useFormattingLocale = (): string =>
  getFormattingLocale(useLocale(), useSite().country)

/**
 * Returns next-intl's formatter, writing in `useFormattingLocale()`. The
 * provider's locale stays the language, which messages and links read.
 */
export const useSiteFormatter = () => {
  const locale = useFormattingLocale()
  const timeZone = useTimeZone()
  return useMemo(
    () => createFormatter({ locale, timeZone }),
    [locale, timeZone],
  )
}
