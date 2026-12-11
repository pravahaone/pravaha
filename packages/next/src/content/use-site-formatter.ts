'use client'

import { useMemo } from 'react'
import { createFormatter, useLocale, useTimeZone } from 'next-intl'

import { formattingLocale } from '@pravahaone/core/lib'
import { useSite } from '@pravahaone/payload-content/client/react'

/** The page's language in the site's country, which amounts are written in. */
export const useFormattingLocale = (): string =>
  formattingLocale(useLocale(), useSite().country)

/**
 * next-intl's `useFormatter`, writing in `useFormattingLocale()`. The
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
