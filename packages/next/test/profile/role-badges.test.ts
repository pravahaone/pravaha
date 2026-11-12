import { describe, expect, it } from 'vitest'

import {
  getEarnedProfileBadges,
  type ProfileBadgeContext,
} from '@pravahaone/payload-profile/lib'

import { ROLE_BADGES } from '../../src/profile/account/role-badges'

const earned = (grants: unknown) =>
  getEarnedProfileBadges(
    {
      checklistComplete: false,
      eligibility: null,
      modules: {},
      now: new Date('2026-09-19T12:00:00Z'),
      user: { email: 'a@example.test', grants, id: 1 },
    } as unknown as ProfileBadgeContext,
    ROLE_BADGES,
  ).map((badge) => badge.id)

describe('the role badges', () => {
  it('names each staff role held, and none for a member', () => {
    expect(
      earned([{ role: 'content:administrator' }, { role: 'content:author' }]),
    ).toEqual(['role-editor', 'role-author'])
    expect(earned([])).toEqual([])
  })

  it('reads an ended grant, or an account with no grants, as no role', () => {
    expect(
      earned([{ role: 'core:superuser', until: '2026-01-01T00:00:00Z' }]),
    ).toEqual([])
    expect(earned(undefined)).toEqual([])
  })
})
