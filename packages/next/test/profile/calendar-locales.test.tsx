import { NextIntlClientProvider } from 'next-intl'
import { es, ptBR } from 'react-day-picker/locale'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import '../../src/profile/account/birthdate-section'
import {
  CalendarLocalesProvider,
  useCalendarLocale,
} from '../../src/profile/lib/calendar-locales'

// The loader the birthdate section gives `next/dynamic`, and a calendar
// that shows the code of the locale it receives.
const lazy = vi.hoisted(() => ({
  load: undefined as (() => Promise<() => React.ReactNode>) | undefined,
}))
vi.mock('next/dynamic', () => ({
  default: (load: () => Promise<() => React.ReactNode>) => {
    lazy.load = load
    return () => null
  },
}))
vi.mock('@pravahaone/ui/components/ui/calendar', () => ({
  Calendar: ({ locale }: { locale?: { code: string } }) => locale?.code,
}))
vi.mock('@pravahaone/payload-profile/api', () => ({ saveAccount: vi.fn() }))

const Code = () => <>{useCalendarLocale()?.code ?? 'the calendar’s own'}</>

const read = (locale: string) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{}}>
      <CalendarLocalesProvider locales={{ es, 'pt-BR': ptBR }}>
        <Code />
      </CalendarLocalesProvider>
    </NextIntlClientProvider>,
  )

describe('the calendar locale a site gives', () => {
  it('is the one for the page’s language', () => {
    expect(read('pt-BR')).toBe('pt-BR')
  })

  it('is the language’s where the site gave none for its region', () => {
    expect(read('es-MX')).toBe('es')
  })

  it('is the calendar’s own English where the site gave neither', () => {
    expect(read('fr')).toBe('the calendar’s own')
    expect(read('pt')).toBe('the calendar’s own')
  })
})

describe('the birthdate calendar', () => {
  it('receives English on an English page of a site that lists no calendar locales', async () => {
    const LocalizedCalendar = await lazy.load!()
    expect(
      renderToStaticMarkup(
        <NextIntlClientProvider locale="en" messages={{}}>
          <CalendarLocalesProvider locales={{}}>
            <LocalizedCalendar />
          </CalendarLocalesProvider>
        </NextIntlClientProvider>,
      ),
    ).toBe('en-US')
  })
})
