import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'
import { getLocationMessages } from '@pravahaone/payload-location/messages'

import { ScheduleView } from '../../src/content/listing/views/schedule'

const en = {
  ...(await getContentMessages('en')),
  ...(await getLocationMessages('en')),
}

vi.mock('next-intl/server', () => ({
  getTimeZone: async () => 'UTC',
  getTranslations: async ({ namespace }: { namespace: string }) =>
    createTranslator({
      locale: 'en',
      messages: en as never,
      namespace,
    } as never),
}))

const item = (title: string, collection: string, kind?: string) => ({
  collection,
  id: title,
  kind: kind ? { value: kind } : undefined,
  location: 'Guest House',
  schedule: { start: '2027-01-04T15:00:00.000Z' },
  timezone: 'UTC',
  title,
})

const renderSchedule = async (items: readonly object[]) =>
  renderToStaticMarkup(await ScheduleView({ items, locale: 'en' } as never))

describe('the schedule view', () => {
  it('says beside its location that an activity is held online, and nothing more of one in person', async () => {
    const html = await renderSchedule([
      item('Choir', 'activities', 'both'),
      item('Walk', 'activities', 'in-person'),
      item('Yoga', 'activities', 'online'),
    ])
    expect(html).toContain('>Guest House · In person and online<')
    expect(html).toContain('>Guest House<')
    expect(html).toContain('>Guest House · Online<')
  })

  it('words the kind of no other collection', async () => {
    const html = await renderSchedule([item('Fair', 'events', 'online')])
    expect(html).toContain('>Guest House<')
    expect(html).not.toContain('Online')
  })
})
