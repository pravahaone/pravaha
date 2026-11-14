'use client'

import type { ReactNode } from 'react'
import { bn, es, fr, hi, ta, te } from 'react-day-picker/locale'

import { CalendarLocalesProvider } from '@pravahaone/next/profile'

/**
 * The birthdate calendar's month names and labels in the site's languages.
 * English is the calendar's own. A language added to `pravaha.config.ts` is
 * added here too, from `react-day-picker/locale`, or its calendar reads in
 * English.
 */
const locales = { bn, es, fr, hi, ta, te }

export const CalendarLocales = ({ children }: { children: ReactNode }) => (
  <CalendarLocalesProvider locales={locales}>
    {children}
  </CalendarLocalesProvider>
)
