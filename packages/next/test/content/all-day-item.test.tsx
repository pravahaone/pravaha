import { createTranslator, NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { AgendaView } from '../../src/content/listing/views/agenda'
import { MonthView } from '../../src/content/listing/views/month'
import { ScheduleView } from '../../src/content/listing/views/schedule'

const en = await getContentMessages('en')

vi.mock('next-intl/server', () => ({
  getTimeZone: async () => 'UTC',
  getTranslations: async ({ namespace }: { namespace: string }) =>
    createTranslator({
      locale: 'en',
      messages: en as never,
      namespace,
    } as never),
}))

// The moments the days begin and end at in Auckland.
const item = (title: string, end: string) => ({
  collection: 'events',
  id: title,
  schedule: { allDay: true, end, start: '2027-10-03T11:00:00.000Z' },
  timezone: 'Pacific/Auckland',
  title,
})
const items = [
  item('Holiday', '2027-10-04T10:59:59.999Z'),
  item('Festival', '2027-10-06T10:59:59.999Z'),
]

const getText = (html: string) =>
  html.replace(/<[^>]*>/g, ' ').replaceAll('\u2009', ' ')

const props = { items, locale: 'en' } as never

describe('an all-day item of a calendar', () => {
  it.each([
    ['agenda', async () => AgendaView(props)],
    ['schedule', async () => ScheduleView(props)],
    [
      'month',
      async () => (
        <NextIntlClientProvider
          locale="en"
          messages={en as never}
          timeZone="UTC"
        >
          <MonthView
            {...(props as object as Parameters<typeof MonthView>[0])}
          />
        </NextIntlClientProvider>
      ),
    ],
  ])('has its days and no hours in the %s view', async (_view, render) => {
    const text = getText(renderToStaticMarkup(await render()))
    expect.soft(text).toContain('Monday, October 4, 2027')
    expect.soft(text).toMatch(/All day/)
    expect.soft(text).toContain('Oct 4 – 6, 2027')
    expect.soft(text).not.toMatch(/\d:\d\d/)
  })
})
