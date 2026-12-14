import { beforeAll, describe, expect, it } from 'vitest'

import {
  audiencesByRoles,
  audienceAccessValue,
  createAccessRegistry,
  declareCapabilities,
  declaredAudiences,
  declareRoles,
  userCan,
  accessValues,
  accessValuesPassed,
} from '../src/access'
import { userWith } from '../src/access/testing'
import { describeRole } from '../src/admin/describe'

/**
 * An audience is a capability declared with a label: granted by
 * roles like any other, and offered by name where a record is walled.
 */

const access = createAccessRegistry()
const config = { custom: { pravaha: { access } } }
const asking = (user: unknown) =>
  ({ payload: { config }, user }) as unknown as Parameters<
    typeof accessValuesPassed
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
    expect(declaredAudiences(access)).toContainEqual({
      key: 'choir.members',
      label: 'Choir members',
      module: 'choir',
    })
    expect(declaredAudiences(access).map(({ key }) => key)).not.toContain(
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
    expect(userCan(access, userWith('choir:singer'), 'choir.members')).toBe(
      true,
    )
    expect(userCan(access, userWith(), 'choir.members')).toBe(false)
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
    expect(audienceAccessValue('choir.members')).toBe('audience:choir.members')
    expect(accessValues(choir)).toEqual([
      'public',
      'member',
      'audience:choir.members',
    ])
  })

  it('is passed by nobody signed out, by any account as member, and by an audience’s holders, and refuses an answer that is no boolean', () => {
    expect(accessValuesPassed(asking(null), choir, inAudience)).toEqual([])
    expect(accessValuesPassed(asking(userWith()), choir, inAudience)).toEqual([
      'member',
    ])
    expect(
      accessValuesPassed(asking(userWith('choir:singer')), choir, inAudience),
    ).toEqual(['member', 'audience:choir.members'])
    // A site's answer that is no boolean, an async one's promise, is refused.
    const pending = (() =>
      Promise.resolve(false)) as unknown as typeof inAudience
    expect(() =>
      accessValuesPassed(asking(userWith()), choir, pending),
    ).toThrow(
      'access: `inAudience` (choir.members) must answer true or false at once, not a promise.',
    )
  })

  it('offers Pravaha’s declared audiences from the roles, read off the config asked', () => {
    expect(audiencesByRoles.audiences(config)).toEqual(
      declaredAudiences(access),
    )
  })
})
