import { beforeAll, describe, expect, it } from 'vitest'

import {
  audiencesByRoles,
  getAudienceAccessValue,
  createAccessRegistry,
  declareCapabilities,
  getDeclaredAudiences,
  declareRoles,
  hasCapability,
  getAccessValues,
  getPassedAccessValues,
} from '../src/access'
import { createTestUser } from '../src/access/testing'
import { describeRole } from '../src/admin/describe'

/**
 * An audience is a capability declared with a label: granted by
 * roles like any other, and offered by name where a record is walled.
 */

const access = createAccessRegistry()
const config = { custom: { pravaha: { access } } }
const asking = (user: unknown) =>
  ({ payload: { config }, user }) as unknown as Parameters<
    typeof getPassedAccessValues
  >[0]

beforeAll(() => {
  declareCapabilities(access, 'choir', [
    {
      audience: { label: 'Choir members' },
      description: 'Sees what is shown to the choir.',
      key: 'choir.members',
    },
    { description: 'Sets the rehearsal plan.', key: 'choir.plan' },
  ])
  declareRoles(access, 'choir', [
    {
      description: 'Sings in the choir.',
      grants: ['choir.members'],
      key: 'singer',
      label: 'Singer',
      requires: { twoFactor: false },
    },
  ])
})

describe('an audience', () => {
  it('is a capability declared with a label, and only those are audiences', () => {
    expect(getDeclaredAudiences(access)).toContainEqual({
      key: 'choir.members',
      label: 'Choir members',
      module: 'choir',
    })
    expect(getDeclaredAudiences(access).map(({ key }) => key)).not.toContain(
      'choir.plan',
    )
  })

  it('needs a label an editor can pick it by', () => {
    expect(() =>
      declareCapabilities(access, 'choir', [
        {
          audience: { label: ' ' },
          description: 'Sees the board’s papers.',
          key: 'choir.board',
        },
      ]),
    ).toThrow(/needs a label/)
  })

  it('is held as any capability is: through a role', () => {
    expect(
      hasCapability(access, createTestUser('choir:singer'), 'choir.members'),
    ).toBe(true)
    expect(hasCapability(access, createTestUser(), 'choir.members')).toBe(false)
  })

  it('is named in the Roles view', () => {
    const role = access.roles.get('choir:singer')!
    expect(describeRole(access, role).capabilities).toEqual([
      {
        audience: 'Choir members',
        description: 'Sees what is shown to the choir.',
        key: 'choir.members',
      },
    ])
  })
})

describe('a wall', () => {
  const choir = [{ key: 'choir.members', label: 'Choir members' }]
  const { inAudience } = audiencesByRoles

  it('offers public, member and each audience, the audience’s value namespaced', () => {
    expect(getAudienceAccessValue('choir.members')).toBe(
      'audience:choir.members',
    )
    expect(getAccessValues(choir)).toEqual([
      'public',
      'member',
      'audience:choir.members',
    ])
  })

  it('is passed by nobody signed out, by any account as member, and by an audience’s holders, and refuses an answer that is no boolean', () => {
    expect(getPassedAccessValues(asking(null), choir, inAudience)).toEqual([])
    expect(
      getPassedAccessValues(asking(createTestUser()), choir, inAudience),
    ).toEqual(['member'])
    expect(
      getPassedAccessValues(
        asking(createTestUser('choir:singer')),
        choir,
        inAudience,
      ),
    ).toEqual(['member', 'audience:choir.members'])
    // A site's answer that is no boolean, an async one's promise, is refused.
    const pending = (() =>
      Promise.resolve(false)) as unknown as typeof inAudience
    expect(() =>
      getPassedAccessValues(asking(createTestUser()), choir, pending),
    ).toThrow(
      'access: `inAudience` (choir.members) must answer true or false at once, not a promise.',
    )
  })

  it('offers Pravaha’s declared audiences from the roles, read off the config asked', () => {
    expect(audiencesByRoles.audiences(config)).toEqual(
      getDeclaredAudiences(access),
    )
  })
})
