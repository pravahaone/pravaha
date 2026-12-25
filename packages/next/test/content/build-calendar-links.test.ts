import { describe, expect, it } from 'vitest'

import { buildCalendarPath } from '@pravahaone/payload-reservation/lib'

import { buildCalendarLinks } from '../../src/content/listing/build-calendar-links'

const payload = { config: { serverURL: 'https://site.example' } }

describe('the addresses a calendar is subscribed to by', () => {
  const links = buildCalendarLinks(
    payload,
    buildCalendarPath('en', 'city-house'),
    'Site: events at R&D "House"',
  )
  const feed =
    'site.example/api/events/calendar.ics?locale=en&location=city-house'

  it('are the feed itself, whole, by https and by webcal', () => {
    expect(links.https).toBe(`https://${feed}`)
    expect(links.webcal).toBe(`webcal://${feed}`)
  })

  it('keep the location in the address each program is handed', () => {
    const google = new URL(links.google)
    expect(google.origin + google.pathname).toBe(
      'https://calendar.google.com/calendar/r',
    )
    expect([...google.searchParams]).toEqual([['cid', links.webcal]])
    for (const [link, origin] of [
      [links.outlookPersonal, 'https://outlook.live.com'],
      [links.outlookWork, 'https://outlook.office.com'],
    ] as const) {
      const outlook = new URL(link)
      expect(outlook.origin + outlook.pathname).toBe(
        `${origin}/calendar/0/addfromweb`,
      )
      expect([...outlook.searchParams]).toEqual([
        ['url', links.webcal],
        ['name', 'Site: events at R&D "House"'],
      ])
    }
  })
})
