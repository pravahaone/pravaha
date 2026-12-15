import { describe, expect, it } from 'vitest'

import { parseGrantEnd } from '../src/cli/users'

describe('a grant’s end given on the command line', () => {
  it('reads a bare date as the end of that day on the site’s clock', () => {
    expect(parseGrantEnd('2026-10-05', 'America/Chicago')?.toISOString()).toBe(
      '2026-10-06T04:59:00.000Z',
    )
  })

  it('takes a date and time as written, and refuses what is no date', () => {
    expect(
      parseGrantEnd('2026-10-05T17:00:00Z', 'America/Chicago')?.toISOString(),
    ).toBe('2026-10-05T17:00:00.000Z')
    expect(parseGrantEnd('autumn', 'America/Chicago')).toBeUndefined()
  })
})
