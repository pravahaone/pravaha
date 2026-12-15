import { createFormatter } from 'next-intl'
import { describe, expect, it } from 'vitest'

import { getDayInZone } from '@pravahaone/core/lib'
import type { ListingItem } from '@pravahaone/payload-content/lib'

import {
  groupByDay,
  formatDay,
  getStart,
} from '../../src/content/listing/schedule'

const item = (id: string, start?: string, date?: string): ListingItem => ({
  collection: 'events',
  id,
  schedule: start ? { start } : undefined,
  date,
  title: id,
})

describe('a calendar’s days', () => {
  it('group the items by the day they start, soonest first, and leave out one with no start', () => {
    const days = groupByDay([
      item('later', '2026-10-02T09:00:00.000Z'),
      item('first', '2026-10-01T18:00:00.000Z'),
      item('dated', undefined, '2026-10-01T08:00:00.000Z'),
      item('never'),
    ])
    expect(days.map(({ day, items }) => [day, items.map((i) => i.id)])).toEqual(
      [
        ['2026-10-01', ['dated', 'first']],
        ['2026-10-02', ['later']],
      ],
    )
  })

  it('read a start from the schedule before the date, and a day in UTC', () => {
    expect(
      getStart(
        item('a', '2026-10-01T23:30:00.000Z', '2026-09-01T00:00:00.000Z'),
      ),
    ).toBe('2026-10-01T23:30:00.000Z')
    expect(getDayInZone('2026-10-01T23:30:00.000Z')).toBe('2026-10-01')
    expect(
      formatDay(
        '2026-10-01',
        createFormatter({ locale: 'en', timeZone: 'UTC' }),
      ),
    ).toBe('Thursday, October 1, 2026')
  })
})
