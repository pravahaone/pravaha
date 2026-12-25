import { describe, expect, it } from 'vitest'

import { getSeatsLeft } from '../../src/reservation/seats-left'

const session = (id: string, capacity: null | number) => ({
  capacity,
  endTime: '2027-01-01T12:00:00.000Z',
  id,
  startTime: '2027-01-01T10:00:00.000Z',
})

describe("an event page's places left", () => {
  it('are counted for a session with a capacity at an event taking registrations', () => {
    const left = getSeatsLeft(
      {
        registrationOpen: true,
        sessions: [session('a', 10), session('b', null)],
      } as never,
      new Map([['a', 12]]),
    )
    expect([...left]).toEqual([['a', 0]])
  })

  it('are not counted at an event that takes no registrations', () => {
    expect(
      getSeatsLeft(
        { registrationOpen: false, sessions: [session('a', null)] } as never,
        new Map(),
      ).size,
    ).toBe(0)
  })

  it('are not counted once registration has closed', () => {
    const closesAt = '2026-12-31T00:00:00.000Z'
    const event = {
      registrationClosesAt: closesAt,
      registrationOpen: true,
      sessions: [session('a', 10)],
    } as never
    expect([
      ...getSeatsLeft(event, new Map(), Date.parse(closesAt) - 1),
    ]).toEqual([['a', 10]])
    expect(getSeatsLeft(event, new Map(), Date.parse(closesAt)).size).toBe(0)
  })
})
