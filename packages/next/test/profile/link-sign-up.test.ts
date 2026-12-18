import { describe, expect, it } from 'vitest'

import { buildLinkSignUpBody } from '../../src/profile/auth-ui/link-sign-up-view'

// A sign-up by link needs its terms tick, as a sign-up by password does:
// without it nothing is sent. The tick goes where the server reads it.

describe('a sign-up by emailed link', () => {
  it('sends nothing without the tick, and the acceptance with it', () => {
    expect(buildLinkSignUpBody('ada@example.com', false, '/en/account')).toBe(
      null,
    )
    expect(buildLinkSignUpBody('ada@example.com', true, '/en/account')).toEqual(
      {
        callbackURL: '/en/account',
        email: 'ada@example.com',
        metadata: { acceptedTerms: true },
      },
    )
  })
})
