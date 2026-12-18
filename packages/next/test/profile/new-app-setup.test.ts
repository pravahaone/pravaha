import { describe, expect, it } from 'vitest'

import {
  shouldOfferFirstAppSetup,
  shouldOfferNewAppSetup,
  shouldShowTwoFactorCard,
} from '../../src/profile/account/new-app-setup'

// Setting up the app anew is offered only where two-step cannot be turned
// off and on: mandatory mode, on an account with a confirmed app.

describe('setting up the app on a new phone', () => {
  it('is offered in mandatory mode to an account with an app, and nowhere else', () => {
    expect(
      shouldOfferNewAppSetup({
        authenticatorApp: true,
        twoFactorMandatory: true,
      }),
    ).toBe(true)
    expect(
      shouldOfferNewAppSetup({
        authenticatorApp: false,
        twoFactorMandatory: true,
      }),
    ).toBe(false)
    expect(
      shouldOfferNewAppSetup({
        authenticatorApp: true,
        twoFactorMandatory: false,
      }),
    ).toBe(false)
    expect(shouldOfferNewAppSetup({})).toBe(false)
  })
})

// A passkey turns two-step on, and the library's card then offers only to
// turn it off. An account in that state is offered the app's set-up.

describe('adding an app to an account whose second step is a passkey', () => {
  const passkeyOnly = {
    authenticatorApp: false,
    hasPasskey: true,
    hasPassword: true,
    twoFactorEnabled: true,
  }

  it('is offered while two-step is on from the passkey and there is no app', () => {
    expect(shouldOfferFirstAppSetup(passkeyOnly)).toBe(true)
  })

  it('is not offered with an app, without a passkey, or in mandatory mode', () => {
    expect(
      shouldOfferFirstAppSetup({ ...passkeyOnly, authenticatorApp: true }),
    ).toBe(false)
    expect(
      shouldOfferFirstAppSetup({ ...passkeyOnly, hasPasskey: false }),
    ).toBe(false)
    expect(
      shouldOfferFirstAppSetup({ ...passkeyOnly, twoFactorMandatory: true }),
    ).toBe(false)
  })

  it('is not offered to an account with no password, which is never asked for the code', () => {
    expect(
      shouldOfferFirstAppSetup({ ...passkeyOnly, hasPassword: false }),
    ).toBe(false)
  })
})

// The app's code is asked after a password and nowhere else, so the card
// that turns the app on is drawn only for an account with a password. One
// whose two-step is already on keeps the card, which is where it is shown
// and turned off.

describe("the library's two-factor card", () => {
  it('is drawn for an account with a password', () => {
    expect(
      shouldShowTwoFactorCard({ hasPassword: true, twoFactorEnabled: false }),
    ).toBe(true)
  })

  it('is not drawn for an account with no password and two-step off', () => {
    expect(
      shouldShowTwoFactorCard({ hasPassword: false, twoFactorEnabled: false }),
    ).toBe(false)
    expect(shouldShowTwoFactorCard({ hasPassword: false })).toBe(false)
  })

  it('is kept for an account with no password whose two-step is on', () => {
    expect(
      shouldShowTwoFactorCard({ hasPassword: false, twoFactorEnabled: true }),
    ).toBe(true)
  })
})
