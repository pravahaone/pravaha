import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import {
  capabilitiesOf,
  declareCapabilities,
  declareRoles,
  rolesHeld,
  undeclaredGrants,
  userCan,
  userCanAll,
  userIsSuperuser,
  userHasPermissionIn,
} from '../src/access'
import { accessForTests, userWith } from '../src/access/testing'

const DAY = 24 * 60 * 60 * 1000

const access = accessForTests()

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

describe('userCan', () => {
  it('is what a held role grants, and nothing else', () => {
    const desk = userWith('hall:desk')
    expect(userCan(access, desk, 'hall.desk')).toBe(true)
    expect(userCan(access, desk, 'hall.bookings')).toBe(false)
    expect(userCan(access, desk, 'core.panel')).toBe(false)
    expect(
      userCanAll(
        access,
        userWith('hall:bookings'),
        'hall.desk',
        'hall.bookings',
      ),
    ).toBe(true)
    expect(userCanAll(access, desk, 'hall.desk', 'hall.bookings')).toBe(false)
    expect(userCanAll(access, desk)).toBe(false)
  })

  it('fails closed: nobody, no grants, an unknown role, an unknown capability', () => {
    expect(userCan(access, null, 'hall.desk')).toBe(false)
    expect(userCan(access, { id: 1 }, 'hall.desk')).toBe(false)
    expect(userCan(access, { grants: 'hall:desk' }, 'hall.desk')).toBe(false)
    expect(userCan(access, userWith('hall:nobody'), 'hall.desk')).toBe(false)
    expect(userCan(access, userWith('hall:desk'), 'hall.nothing')).toBe(false)
    // The field the platform had before is read by nothing.
    expect(userCan(access, { roles: ['admin'] }, 'hall.desk')).toBe(false)
  })

  it('ends when the grant says, read at the check', () => {
    const now = Date.parse('2026-10-04T12:00:00Z')
    const until = (at: number) => ({
      grants: [{ role: 'hall:desk', until: new Date(at).toISOString() }],
    })
    expect(
      rolesHeld(access, until(now + DAY), now).map((role) => role.key),
    ).toEqual(['hall:desk'])
    expect(rolesHeld(access, until(now - 1), now)).toEqual([])
    expect(rolesHeld(access, until(now), now)).toEqual([])
    // A date nobody can read ends the grant.
    expect(
      rolesHeld(
        access,
        { grants: [{ role: 'hall:desk', until: 'soon' }] },
        now,
      ),
    ).toEqual([])
    expect(userCan(access, until(Date.now() - DAY), 'hall.desk')).toBe(false)
    expect(userCan(access, until(Date.now() + DAY), 'hall.desk')).toBe(true)
  })

  it('counts nothing from a role the site has off', () => {
    expect(userCan(access, userWith('hall:auditor'), 'hall.prices')).toBe(false)
  })

  it('gives the superuser every capability, declared or not yet', () => {
    const superuser = userWith('core:superuser')
    expect(userIsSuperuser(access, superuser)).toBe(true)
    expect(userCan(access, superuser, 'hall.prices')).toBe(true)
    expect(userCan(access, superuser, 'core.assignRoles')).toBe(true)
    expect(capabilitiesOf(access, superuser)).toEqual(
      expect.arrayContaining(['core.panel', 'hall.bookings', 'hall.prices']),
    )
    expect(userIsSuperuser(access, userWith('hall:bookings'))).toBe(false)
    expect(userCan(access, userWith('hall:bookings'), 'core.assignRoles')).toBe(
      false,
    )
  })

  it('says which module someone works in, for deny-by-default access', () => {
    expect(userHasPermissionIn(access, userWith('hall:desk'), 'hall')).toBe(
      true,
    )
    expect(userHasPermissionIn(access, userWith('hall:desk'), 'core')).toBe(
      false,
    )
    expect(userHasPermissionIn(access, userWith('hall:desk'), 'hall')).toBe(
      true,
    )
    expect(userHasPermissionIn(access, userWith('hall:desk'), 'core')).toBe(
      false,
    )
    expect(
      userHasPermissionIn(access, userWith('core:superuser'), 'anything'),
    ).toBe(true)
    expect(userHasPermissionIn(access, { grants: [] }, 'hall')).toBe(false)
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
      userHasPermissionIn(access, userWith('hall:keyholder'), 'hall'),
    ).toBe(true)
    expect(
      userHasPermissionIn(access, userWith('hall:keyholder'), 'keys'),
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
    expect(userHasPermissionIn(access, userWith('hall:books'), 'ledger')).toBe(
      true,
    )
    expect(userHasPermissionIn(access, userWith('hall:desk'), 'ledger')).toBe(
      false,
    )
    expect(userHasPermissionIn(access, userWith('hall:desk'), 'ledger')).toBe(
      false,
    )
  })
})

describe('two-step verification', () => {
  it('leaves a role that asks for it inert until its holder enrolls, once enforced', () => {
    const bookings = userWith('hall:bookings')
    expect(userCan(access, bookings, 'hall.bookings')).toBe(true)

    access.enforceTwoFactor = true
    expect(userCan(access, bookings, 'hall.bookings')).toBe(false)
    expect(
      userCan(access, { ...bookings, twoFactorEnabled: true }, 'hall.bookings'),
    ).toBe(true)
    // Still held: a grant is not made twice because it is not in force yet.
    expect(rolesHeld(access, bookings).map((role) => role.key)).toEqual([
      'hall:bookings',
    ])
    // A role that does not ask is not affected.
    expect(userCan(access, userWith('hall:desk'), 'hall.desk')).toBe(true)
    expect(userCan(access, userWith('core:superuser'), 'hall.prices')).toBe(
      false,
    )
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
    expect(undeclaredGrants(access)).toEqual([])
    declareRoles(access, 'annex', [
      {
        key: 'keys',
        label: 'Keys',
        description: 'Holds the keys.',
        grants: ['annex.unlock'],
      },
    ])
    expect(undeclaredGrants(access)).toEqual([
      'annex:keys grants "annex.unlock", which no module declares',
    ])
    declareCapabilities(access, 'annex', [
      { key: 'annex.unlock', description: 'Unlock the annex.' },
    ])
    expect(undeclaredGrants(access)).toEqual([])
  })
})
