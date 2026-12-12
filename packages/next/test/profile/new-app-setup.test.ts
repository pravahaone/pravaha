import { describe, expect, it } from 'vitest'

import { offersNewAppSetup } from '../../src/profile/account/new-app-setup'

// Setting up the app anew is offered only where two-step cannot be turned
// off and on: mandatory mode, on an account with a confirmed app.

describe('setting up the app on a new phone', () => {
  it('is offered in mandatory mode to an account with an app, and nowhere else', () => {
    expect(
      offersNewAppSetup({ authenticatorApp: true, twoFactorMandatory: true }),
    ).toBe(true)
    expect(
      offersNewAppSetup({ authenticatorApp: false, twoFactorMandatory: true }),
    ).toBe(false)
    expect(
      offersNewAppSetup({ authenticatorApp: true, twoFactorMandatory: false }),
    ).toBe(false)
    expect(offersNewAppSetup({})).toBe(false)
  })
})
