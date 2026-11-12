'use client'

import { createContext, use, type ReactNode } from 'react'
import { useLocale } from 'next-intl'
import type { DayPickerLocale } from 'react-day-picker'

/**
 * A site's calendar locales by site locale: date-fns' month and weekday
 * names with react-day-picker's labels, which a screen reader hears for the
 * month buttons, the dropdowns and each day.
 */
export type CalendarLocales = Readonly<Record<string, DayPickerLocale>>

const CalendarLocalesContext = createContext<CalendarLocales>({})

/**
 * Gives the account pages beneath it the site's calendar locales, from
 * `react-day-picker/locale`. The birthdate calendar loads English itself,
 * so a site lists its other languages; a language it leaves out reads in
 * English.
 */
export const CalendarLocalesProvider = ({
  children,
  locales,
}: {
  children: ReactNode
  locales: CalendarLocales
}) => (
  <CalendarLocalesContext value={locales}>{children}</CalendarLocalesContext>
)

/**
 * Returns the site's calendar locale for the page's language, else the one
 * for that language without its region; undefined where the site gave
 * neither, and the birthdate calendar passes its English.
 */
export const useCalendarLocale = (): DayPickerLocale | undefined => {
  const locales = use(CalendarLocalesContext)
  const locale = useLocale()
  return locales[locale] ?? locales[locale.split('-')[0] ?? '']
}
