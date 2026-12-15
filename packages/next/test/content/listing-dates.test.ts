import { createFormatter } from 'next-intl'
import { describe, expect, it } from 'vitest'

import { getFormattingLocale } from '@pravahaone/core/lib'

import { formatListingDate } from '../../src/content/listing/format-date'

const en = createFormatter({ locale: 'en', timeZone: 'UTC' })

describe('a date as far as it is known, printed', () => {
  it('prints a session’s start as the day it falls on at its place', () => {
    // 9 PM in Chicago on October 2 is 02:00 UTC on October 3.
    const start = '2026-10-03T02:00:00.000Z'
    expect(formatListingDate(start, en)).toBe('Oct 3, 2026')
    expect(formatListingDate(start, en, {}, 'America/Chicago')).toBe(
      'Oct 2, 2026',
    )
  })

  it('prints only what is known, and a span as the language writes one', () => {
    expect(formatListingDate('1957-03-04T12:00:00.000Z', en)).toBe(
      'Mar 4, 1957',
    )
    expect(
      formatListingDate('1957-03-01T12:00:00.000Z', en, {
        precision: 'month',
      }),
    ).toBe('March 1957')
    expect(
      formatListingDate('1857-01-01T12:00:00.000Z', en, {
        precision: 'year',
      }),
    ).toBe('1857')
    expect(
      formatListingDate('1938-01-01T12:00:00.000Z', en, {
        end: '1965-01-01T12:00:00.000Z',
        precision: 'year',
      }),
    ).toMatch(/^1938\s–\s1965$/)
  })

  it('writes the day in the site’s country, with the page’s language', () => {
    const inBritain = createFormatter({
      locale: getFormattingLocale('en', 'GB'),
      timeZone: 'UTC',
    })
    expect(formatListingDate('1957-03-04T12:00:00.000Z', inBritain)).toBe(
      '4 Mar 1957',
    )
  })
})
