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

const event = (start: string, end: string) => ({
  collection: 'events',
  id: start,
  schedule: { end, start },
  timezone: 'America/Chicago',
  title: 'Retreat',
})
// Friday 7 PM to Sunday 1:30 PM in Chicago.
const severalDays = event(
  '2027-01-09T01:00:00.000Z',
  '2027-01-10T19:30:00.000Z',
)
// 6 PM to 8 PM in Chicago, which is over midnight in UTC.
const oneDay = event('2027-01-09T00:00:00.000Z', '2027-01-09T02:00:00.000Z')

/** The text a view draws, its markup and narrow spaces taken out. */
const textOf = (element: React.ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en as never} timeZone="UTC">
      {element}
    </NextIntlClientProvider>,
  )
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')

const views = {
  agenda: async (item: object) =>
    textOf(await AgendaView({ items: [item], locale: 'en' } as never)),
  month: async (item: object) =>
    textOf(<MonthView items={[item] as never} locale="en" />),
  schedule: async (item: object) =>
    textOf(await ScheduleView({ items: [item], locale: 'en' } as never)),
}

describe.each(Object.entries(views))('the %s view', (name, draw) => {
  it('names the last day of an event of several days', async () => {
    const drawn = await draw(severalDays)
    const times = drawn.match(/7:00 PM CST – Sun, Jan 10, 1:30 PM CST/g)
    // The month view draws the chosen day's list and the phone's.
    expect(times, drawn).toHaveLength(name === 'month' ? 2 : 1)
  })

  it('names no day beside the end of an event of one day', async () => {
    expect(await draw(oneDay)).toMatch(/6:00 PM CST – 8:00 PM CST/)
  })
})
