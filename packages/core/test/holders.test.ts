import { beforeAll, describe, expect, it, vi } from 'vitest'

import { declareCapabilities, declareRoles } from '../src/access'
import { createTestAccessRegistry } from '../src/access/testing'
import { getCapabilityHolders } from '../src/users/users'

const access = createTestAccessRegistry()

beforeAll(() => {
  declareCapabilities(access, 'inn', [
    { key: 'inn.confirm', description: 'Confirm a stay.' },
    { key: 'inn.clean', description: 'Turn a room over.' },
  ])
  declareRoles(access, 'inn', [
    {
      key: 'keeper',
      label: 'Keeper',
      description: 'Confirms stays.',
      grants: ['inn.confirm'],
    },
    {
      key: 'cleaner',
      label: 'Cleaner',
      description: 'Turns rooms over.',
      grants: ['inn.clean'],
    },
  ])
})

describe('getCapabilityHolders', () => {
  it('is whoever may do it, the superuser among them, and nobody whose grant has ended', async () => {
    const find = vi.fn().mockResolvedValue({
      docs: [
        { email: 'keeper@x', grants: [{ role: 'inn:keeper' }], id: 1 },
        { email: 'cleaner@x', grants: [{ role: 'inn:cleaner' }], id: 2 },
        { email: 'super@x', grants: [{ role: 'core:superuser' }], id: 3 },
        {
          email: 'past@x',
          grants: [{ role: 'inn:keeper', until: '2001-01-01T00:00:00.000Z' }],
          id: 4,
        },
      ],
    })
    const payload = { config: { custom: { pravaha: { access } } }, find }
    const holders = await getCapabilityHolders(payload as never, 'inn.confirm')
    expect(holders.map((holder) => holder.email)).toEqual([
      'keeper@x',
      'super@x',
    ])
  })
})

describe('getCapabilityHolders at a location', () => {
  it('is whoever holds one of the capabilities there, or everywhere', async () => {
    const scoped = createTestAccessRegistry()
    declareCapabilities(scoped, 'inn', [
      {
        key: 'inn.coordinate',
        description: 'Confirm stays.',
        scope: 'location',
      },
      { key: 'inn.confirm', description: 'Confirm any stay.' },
    ])
    declareRoles(scoped, 'inn', [
      {
        key: 'coordinator',
        label: 'Coordinator',
        description: 'Confirms stays where granted.',
        grants: ['inn.coordinate'],
        scope: 'location',
      },
      {
        key: 'keeper',
        label: 'Keeper',
        description: 'Confirms any stay.',
        grants: ['inn.confirm'],
      },
    ])
    const find = vi.fn().mockResolvedValue({
      docs: [
        {
          email: 'here@x',
          grants: [{ locations: ['a'], role: 'inn:coordinator' }],
          id: 1,
        },
        {
          email: 'there@x',
          grants: [{ locations: ['b'], role: 'inn:coordinator' }],
          id: 2,
        },
        { email: 'keeper@x', grants: [{ role: 'inn:keeper' }], id: 3 },
      ],
    })
    const payload = {
      config: { custom: { pravaha: { access: scoped } } },
      find,
    }
    const holders = await getCapabilityHolders(
      payload as never,
      ['inn.confirm', 'inn.coordinate'],
      undefined,
      'a',
    )
    expect(holders.map((holder) => holder.email)).toEqual([
      'here@x',
      'keeper@x',
    ])
  })
})
