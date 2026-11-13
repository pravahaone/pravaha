import { describe, expect, it } from 'vitest'

import { timeZoneOf } from '@pravahaone/payload-location/lib'

import { sessionName } from '../../src/reservation/session-name'

// Half past seven in the evening in Chicago (CDT, UTC−5) is half past
// midnight the next day in UTC.
const evening = '2026-10-04T00:30:00.000Z'

describe('a session on the venue’s clock', () => {
  it('names a desk session by its day on that clock', () => {
    const session = { endTime: evening, id: 'one', startTime: evening }
    expect(sessionName(session, 'en-US', 'America/Chicago')).toContain(
      'Oct 3, 2026',
    )
    expect(
      sessionName(
        { ...session, label: 'Evening talk' },
        'en-US',
        'America/Chicago',
      ),
    ).toBe('Evening talk · Sat, Oct 3')
  })

  it('reads a location’s zone, and no zone from an id or an unset one', () => {
    expect(timeZoneOf({ timeZone: 'America/Chicago' })).toBe('America/Chicago')
    expect(timeZoneOf({ timeZone: null })).toBeUndefined()
    expect(timeZoneOf('a-location-id')).toBeUndefined()
    expect(timeZoneOf(null)).toBeUndefined()
  })
})
