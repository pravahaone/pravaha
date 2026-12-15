import { describe, expect, it } from 'vitest'

import { resolveReservationOptions } from '@pravahaone/payload-reservation/options'
import { createTestWalletOptions } from '@pravahaone/payload-reservation/testing'

import {
  describeAppleWallet,
  describeDeadlines,
  describeGoogleWallet,
} from '../src/env/reservation'

/** The reservation plugin's lines of the boot report, read from the options it resolved. */

describe('the reservation’s hours and numbers in the boot report', () => {
  it('stand under the reservation section, each named for what its variable sets', () => {
    const report = describeDeadlines(resolveReservationOptions())({})
    expect(report.domain).toBe('reservation')
    expect(report.entries.map((entry) => [entry.envVar, entry.name])).toEqual([
      [
        'RESERVATION_SELF_SERVICE_DEADLINE_HOURS',
        'hours before the start until which a guest may change or cancel',
      ],
      [
        'RESERVATION_REMINDER_HOURS_BEFORE',
        'hours before a registration’s start that its reminder is sent',
      ],
      [
        'RESERVATION_LARGEST_PARTY',
        'largest party per registration, unless the event sets one',
      ],
      [
        'RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE',
        'check-in opens (minutes before a session), unless the event sets it',
      ],
    ])
  })

  it('say which are the defaults and which the site’s', () => {
    const sources = (
      options?: Parameters<typeof resolveReservationOptions>[0],
    ) =>
      describeDeadlines(resolveReservationOptions(options))({}).entries.map(
        (entry) => entry.source,
      )
    expect(sources()).toEqual(['default', 'default', 'default', 'default'])
    expect(
      sources({ deadlines: { reminderHoursBefore: 72, selfServiceHours: 6 } }),
    ).toEqual(['env', 'env', 'default', 'default'])
  })

  it('name the largest party and when check-in opens', () => {
    const report = describeDeadlines(
      resolveReservationOptions({
        checkInOpensMinutesBefore: 90,
        largestParty: 8,
      }),
    )({})
    expect(
      report.entries.find(
        (entry) => entry.envVar === 'RESERVATION_LARGEST_PARTY',
      ),
    ).toMatchObject({ source: 'env', value: '8' })
    expect(
      report.entries.find(
        (entry) => entry.envVar === 'RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE',
      ),
    ).toMatchObject({ source: 'env', value: '90 min' })
    expect(report.knownEnvVars).toEqual(
      expect.arrayContaining([
        'RESERVATION_LARGEST_PARTY',
        'RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE',
      ]),
    )
  })
})

describe('the wallets in the boot report', () => {
  const wallet = createTestWalletOptions()

  it('names the pass type and when its certificates run out, and never a key', () => {
    const resolved = resolveReservationOptions({
      wallet: {
        apple: { ...wallet.apple, wwdr: undefined },
        google: wallet.google,
      },
    })
    const apple = describeAppleWallet(resolved)({
      APPLE_WALLET_PASS_TYPE_ID: 'pass.test.pravaha.ticket',
    })
    const values = apple.entries.map((entry) => entry.value).join('\n')
    expect(values).toContain('pass.test.pravaha.ticket (team TESTTEAM00)')
    expect(values).toMatch(/^valid until \d{4}-\d{2}-\d{2}$/m)
    expect(values).toContain('G4, shipped, valid until 2030-12-10')
    // The test certificate was not issued under Apple's G4, so every pass
    // it signed with G4 would be refused: the report says so.
    expect(apple.warnings.map((warning) => warning.message)).toEqual([
      expect.stringContaining(
        'was issued under Test WWDR (not Apple), not the WWDR intermediate the passes carry (G4)',
      ),
    ])
    const google = describeGoogleWallet(resolved)({})
    expect(google.entries.map((entry) => entry.value)).toContain(
      wallet.google.serviceAccount.clientEmail,
    )
    for (const domain of [apple, google]) {
      expect(JSON.stringify(domain)).not.toContain('PRIVATE KEY')
    }
    expect(
      describeAppleWallet(resolveReservationOptions())({}).entries[0]!.value,
    ).toContain('not offered')
  })

  it('is quiet when the certificate, its intermediate and its key belong together, and names whichever does not', () => {
    const report = (apple: typeof wallet.apple) =>
      describeAppleWallet(resolveReservationOptions({ wallet: { apple } }))(
        {},
      ).warnings.map((warning) => warning.envVar)
    expect(report(wallet.apple)).toEqual([])
    const other = createTestWalletOptions().apple
    expect(report({ ...wallet.apple, key: other.key })).toEqual([
      'APPLE_WALLET_KEY',
    ])
    expect(report({ ...wallet.apple, wwdr: other.wwdr })).toEqual([
      'APPLE_WALLET_CERTIFICATE',
    ])
    expect(report({ ...wallet.apple, key: 'not a key' })).toEqual([
      'APPLE_WALLET_KEY',
    ])
  })
})
