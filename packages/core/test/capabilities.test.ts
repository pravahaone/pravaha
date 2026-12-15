import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import {
  getCapabilities,
  declareCapabilities,
  declareRoles,
  getRolesHeld,
  getUndeclaredGrants,
  hasCapability,
  hasEveryCapability,
  isSuperuser,
  hasCapabilityInModule,
} from '../src/access'
import { createTestAccessRegistry, createTestUser } from '../src/access/testing'

const DAY = 24 * 60 * 60 * 1000

const access = createTestAccessRegistry()

beforeAll(() => {
  declareCapabilities(access, 'hall', [
    { key: 'hall.desk', description: 'Check people in.' },
    { key: 'hall.bookings', description: 'Change any booking.' },
    { key: 'hall.prices', description: 'Set prices.' },
  ])
  declareRoles(access, 'hall', [
    {
      key: 'desk',
      label: 'Desk',
      description: 'Checks people in at the door.',
      grants: ['hall.desk'],
      requires: { twoFactor: false },
    },
    {
      key: 'bookings',
      label: 'Bookings',
      description: 'Reads and changes any booking.',
      grants: ['hall.desk', 'hall.bookings'],
    },
    {
      key: 'auditor',
      label: 'Auditor',
      description: 'Shipped, and off until a site enables it.',
      enabled: false,
      grants: ['hall.prices'],
    },
  ])
})

afterEach(() => {
  access.enforceTwoFactor = false
})

describe('hasCapability', () => {
  it('is what a held role grants, and nothing else', () => {
    const desk = createTestUser('hall:desk')
    expect(hasCapability(access, desk, 'hall.desk')).toBe(true)
    expect(hasCapability(access, desk, 'hall.bookings')).toBe(false)
    expect(hasCapability(access, desk, 'core.panel')).toBe(false)
    expect(
      hasEveryCapability(
        access,
        createTestUser('hall:bookings'),
        'hall.desk',
        'hall.bookings',
      ),
    ).toBe(true)
    expect(hasEveryCapability(access, desk, 'hall.desk', 'hall.bookings')).toBe(
      false,
    )
    expect(hasEveryCapability(access, desk)).toBe(false)
  })

  it('fails closed: nobody, no grants, an unknown role, an unknown capability', () => {
    expect(hasCapability(access, null, 'hall.desk')).toBe(false)
    expect(hasCapability(access, { id: 1 }, 'hall.desk')).toBe(false)
    expect(hasCapability(access, { grants: 'hall:desk' }, 'hall.desk')).toBe(
      false,
    )
    expect(
      hasCapability(access, createTestUser('hall:nobody'), 'hall.desk'),
    ).toBe(false)
    expect(
      hasCapability(access, createTestUser('hall:desk'), 'hall.nothing'),
    ).toBe(false)
    // The field the platform had before is read by nothing.
    expect(hasCapability(access, { roles: ['admin'] }, 'hall.desk')).toBe(false)
  })

  it('ends when the grant says, read at the check', () => {
    const now = Date.parse('2026-10-04T12:00:00Z')
    const until = (at: number) => ({
      grants: [{ role: 'hall:desk', until: new Date(at).toISOString() }],
    })
    expect(
      getRolesHeld(access, until(now + DAY), now).map((role) => role.key),
    ).toEqual(['hall:desk'])
    expect(getRolesHeld(access, until(now - 1), now)).toEqual([])
    expect(getRolesHeld(access, until(now), now)).toEqual([])
    // A date nobody can read ends the grant.
    expect(
      getRolesHeld(
        access,
        { grants: [{ role: 'hall:desk', until: 'soon' }] },
        now,
      ),
    ).toEqual([])
    expect(hasCapability(access, until(Date.now() - DAY), 'hall.desk')).toBe(
      false,
    )
    expect(hasCapability(access, until(Date.now() + DAY), 'hall.desk')).toBe(
      true,
    )
  })

  it('counts nothing from a role the site has off', () => {
    expect(
      hasCapability(access, createTestUser('hall:auditor'), 'hall.prices'),
    ).toBe(false)
  })

  it('gives the superuser every capability, declared or not yet', () => {
    const superuser = createTestUser('core:superuser')
    expect(isSuperuser(access, superuser)).toBe(true)
    expect(hasCapability(access, superuser, 'hall.prices')).toBe(true)
    expect(hasCapability(access, superuser, 'core.assignRoles')).toBe(true)
    expect(getCapabilities(access, superuser)).toEqual(
      expect.arrayContaining(['core.panel', 'hall.bookings', 'hall.prices']),
    )
    expect(isSuperuser(access, createTestUser('hall:bookings'))).toBe(false)
    expect(
      hasCapability(
        access,
        createTestUser('hall:bookings'),
        'core.assignRoles',
      ),
    ).toBe(false)
  })

  it('says which module someone works in, for deny-by-default access', () => {
    expect(
      hasCapabilityInModule(access, createTestUser('hall:desk'), 'hall'),
    ).toBe(true)
    expect(
      hasCapabilityInModule(access, createTestUser('hall:desk'), 'core'),
    ).toBe(false)
    expect(
      hasCapabilityInModule(
        access,
        createTestUser('core:superuser'),
        'anything',
      ),
    ).toBe(true)
    expect(hasCapabilityInModule(access, { grants: [] }, 'hall')).toBe(false)
    // By who declared the capability, not by how its key begins.
    declareCapabilities(access, 'hall', [
      { key: 'keys.lend', description: 'Lend the hall’s keys.' },
    ])
    declareRoles(access, 'hall', [
      {
        key: 'keyholder',
        label: 'Keyholder',
        description: 'Lends the keys.',
        grants: ['keys.lend'],
        requires: { twoFactor: false },
      },
    ])
    expect(
      hasCapabilityInModule(access, createTestUser('hall:keyholder'), 'hall'),
    ).toBe(true)
    expect(
      hasCapabilityInModule(access, createTestUser('hall:keyholder'), 'keys'),
    ).toBe(false)
    // A capability declared under another module's name is work in that
    // module: entering the panel is work in `core` and is not work in
    // `ledger`.
    declareCapabilities(access, 'ledger', [
      { key: 'ledger.inbox', description: 'Works the inbox.' },
    ])
    declareRoles(access, 'hall', [
      {
        key: 'books',
        label: 'Books',
        description: 'Works the inbox.',
        grants: ['core.panel', 'ledger.inbox'],
        requires: { twoFactor: false },
      },
      {
        key: 'panel-only',
        label: 'Panel only',
        description: 'Enters the panel.',
        grants: ['core.panel'],
        requires: { twoFactor: false },
      },
    ])
    expect(
      hasCapabilityInModule(access, createTestUser('hall:books'), 'ledger'),
    ).toBe(true)
    expect(
      hasCapabilityInModule(access, createTestUser('hall:desk'), 'ledger'),
    ).toBe(false)
    expect(
      hasCapabilityInModule(
        access,
        createTestUser('hall:panel-only'),
        'ledger',
      ),
    ).toBe(false)
  })
})

describe('two-step verification', () => {
  it('leaves a role that asks for it inert until its holder enrolls, once enforced', () => {
    const bookings = createTestUser('hall:bookings')
    expect(hasCapability(access, bookings, 'hall.bookings')).toBe(true)

    access.enforceTwoFactor = true
    expect(hasCapability(access, bookings, 'hall.bookings')).toBe(false)
    expect(
      hasCapability(
        access,
        { ...bookings, twoFactorEnabled: true },
        'hall.bookings',
      ),
    ).toBe(true)
    // Still held: a grant is not made twice because it is not in force yet.
    expect(getRolesHeld(access, bookings).map((role) => role.key)).toEqual([
      'hall:bookings',
    ])
    // A role that does not ask is not affected.
    expect(
      hasCapability(access, createTestUser('hall:desk'), 'hall.desk'),
    ).toBe(true)
    expect(
      hasCapability(access, createTestUser('core:superuser'), 'hall.prices'),
    ).toBe(false)
  })
})

describe('declarations', () => {
  it('take the same thing twice and refuse two things under one key', () => {
    expect(() =>
      declareCapabilities(access, 'hall', [
        { key: 'hall.desk', description: 'Check people in.' },
      ]),
    ).not.toThrow()
    expect(() =>
      declareCapabilities(access, 'hall', [
        { key: 'hall.desk', description: 'Something else.' },
      ]),
    ).toThrow(/declared twice/)
    expect(() =>
      declareRoles(access, 'hall', [
        {
          key: 'desk',
          label: 'Desk',
          description: 'Another job.',
          grants: ['hall.prices'],
        },
      ]),
    ).toThrow(/declared twice/)
  })

  it('refuse a key of the wrong shape, a missing description, and a second superuser', () => {
    expect(() =>
      declareCapabilities(access, 'hall', [{ key: 'desk', description: 'x' }]),
    ).toThrow(/<module>\.<act>/)
    expect(() =>
      declareCapabilities(access, 'hall', [
        { key: 'hall.other', description: ' ' },
      ]),
    ).toThrow(/description/)
    expect(() =>
      declareRoles(access, 'hall', [
        { key: 'ghost', label: 'Ghost', description: '', grants: [] },
      ]),
    ).toThrow(/label and a description/)
    expect(() =>
      declareRoles(access, 'hall', [
        {
          key: 'everything',
          label: 'Everything',
          description: 'All of it.',
          grants: '*',
        },
      ]),
    ).toThrow(/only core:superuser/)
  })

  it('reports a role that grants what no module declares', () => {
    expect(getUndeclaredGrants(access)).toEqual([])
    declareRoles(access, 'annex', [
      {
        key: 'keys',
        label: 'Keys',
        description: 'Holds the keys.',
        grants: ['annex.unlock'],
      },
    ])
    expect(getUndeclaredGrants(access)).toEqual([
      'annex:keys grants "annex.unlock", which no module declares',
    ])
    declareCapabilities(access, 'annex', [
      { key: 'annex.unlock', description: 'Unlock the annex.' },
    ])
    expect(getUndeclaredGrants(access)).toEqual([])
  })
})
