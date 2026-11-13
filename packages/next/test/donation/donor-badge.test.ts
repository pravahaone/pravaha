import { describe, expect, it } from 'vitest'

import type { ProfileBadgeContext } from '@pravahaone/payload-profile/lib'

import { donorBadge } from '../../src/donation/badges'

const context = (lastDonatedAt: unknown): ProfileBadgeContext =>
  ({
    modules: { donation: { lastDonatedAt } },
    now: new Date('2026-09-19T12:00:00Z'),
  }) as unknown as ProfileBadgeContext

describe('the donor badge', () => {
  it('is earned by a completed donation inside the window', () => {
    expect(donorBadge().isEarned(context('2023-09-20T00:00:00Z'))).toBe(true)
    expect(donorBadge().isEarned(context('2023-09-18T00:00:00Z'))).toBe(false)
    expect(
      donorBadge({ years: 1 }).isEarned(context('2025-01-01T00:00:00Z')),
    ).toBe(false)
  })

  it('is not earned while the fact is unknown', () => {
    expect(donorBadge().isEarned(context(null))).toBe(false)
    expect(donorBadge().isEarned(context(undefined))).toBe(false)
  })
})
