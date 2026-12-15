import { createFormatter } from 'next-intl'
import { describe, expect, it } from 'vitest'

import { getLocationTimezone } from '@pravahaone/payload-location/lib'

import { formatSessionName } from '../../src/reservation/format-session-name'

const format = createFormatter({ locale: 'en-US' })

// Half past seven in the evening in Chicago (CDT, UTC−5) is half past
// midnight the next day in UTC.
const evening = '2026-10-04T00:30:00.000Z'

describe('a session on the venue’s clock', () => {
  it('names a desk session by its day on that clock', () => {
    const session = { endTime: evening, id: 'one', startTime: evening }
    expect(formatSessionName(session, format, 'America/Chicago')).toContain(
      'Oct 3, 2026',
    )
    expect(
      formatSessionName(
        { ...session, label: 'Evening talk' },
        format,
        'America/Chicago',
      ),
    ).toBe('Evening talk · Sat, Oct 3')
  })

  it('reads a location’s zone, and no zone from an id or an unset one', () => {
    expect(getLocationTimezone({ timezone: 'America/Chicago' })).toBe(
      'America/Chicago',
    )
    expect(getLocationTimezone({ timezone: null })).toBeUndefined()
    expect(getLocationTimezone('a-location-id')).toBeUndefined()
    expect(getLocationTimezone(null)).toBeUndefined()
  })
})
