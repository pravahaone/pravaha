import { describe, expect, it } from 'vitest'

import type { ProfileBadgeContext } from '@pravahaone/payload-profile/lib'

import { createDonorBadge } from '../../src/donation/badges'

const context = (lastDonatedAt: unknown): ProfileBadgeContext =>
  ({
    modules: { donation: { lastDonatedAt } },
    now: new Date('2026-09-19T12:00:00Z'),
  }) as unknown as ProfileBadgeContext

describe('the donor badge', () => {
  it('is earned by a completed donation inside the window', () => {
    expect(createDonorBadge().isEarned(context('2023-09-20T00:00:00Z'))).toBe(
      true,
    )
    expect(createDonorBadge().isEarned(context('2023-09-18T00:00:00Z'))).toBe(
      false,
    )
    expect(
      createDonorBadge({ years: 1 }).isEarned(context('2025-01-01T00:00:00Z')),
    ).toBe(false)
  })

  it('is not earned while the fact is unknown', () => {
    expect(createDonorBadge().isEarned(context(null))).toBe(false)
    expect(createDonorBadge().isEarned(context(undefined))).toBe(false)
  })
})
