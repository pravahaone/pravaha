import { describe, expect, it } from 'vitest'

import { buildLinkSignUpBody } from '../../src/profile/auth-ui/link-sign-up'

// A sign-up by link needs the screen's one terms tick, as a sign-up by
// password does: without it nothing is sent.

describe('a sign-up by emailed link', () => {
  it('sends nothing without the tick, and the acceptance with it', () => {
    expect(buildLinkSignUpBody('ada@example.com', false, '/en/account')).toBe(
      null,
    )
    expect(buildLinkSignUpBody('ada@example.com', true, '/en/account')).toEqual(
      {
        acceptedTerms: true,
        callbackURL: '/en/account',
        email: 'ada@example.com',
      },
    )
  })
})
