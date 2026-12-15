import { beforeAll, describe, expect, it } from 'vitest'

import type { Config, Field, FieldAccess } from 'payload'
import {
  fieldAffectsData,
  fieldHasSubFields,
  fieldIsPresentationalOnly,
} from 'payload/shared'

import {
  canCreateUsers,
  canCreatePersonField,
  declareCapabilities,
  declareRoles,
  canReadUsers,
  canReadPersonField,
  canFindOtherUsers,
  canReadOtherUsers,
} from '../src/access'
import {
  createTestAccessRegistry,
  createTestRequest,
  createTestUser,
} from '../src/access/testing'
import { applyUsersFieldAccess } from '../src/plugin/users'

/**
 * Who reads an account that is not their own: the
 * rule is core's, the capabilities are whoever registers them. Here a test
 * module stands in for the profile module.
 */
const access = createTestAccessRegistry()

const config = (): Config =>
  ({
    custom: { pravaha: { access } },
    collections: [
      {
        slug: 'users',
        fields: [
          { name: 'name', type: 'text' },
          { name: 'email', type: 'email' },
          { name: 'birthdate', type: 'text' },
          {
            type: 'row',
            fields: [
              { name: 'phoneNumber', type: 'text' },
              { name: 'timezone', type: 'text' },
            ],
          },
          {
            name: 'token',
            type: 'text',
            access: { read: () => false },
          },
          { name: 'resend', type: 'ui', admin: { components: {} } },
          // An unnamed group only arranges its fields, as a row does.
          { type: 'group', fields: [{ name: 'nickname', type: 'text' }] },
          // What a module adds next year, with no thought for who reads it.
          { name: 'addedLater', type: 'text' },
        ],
      },
    ],
  }) as unknown as Config

/** A field as far as this test reads one: its read and create rules. */
type Guarded = { access?: { create?: FieldAccess; read?: FieldAccess } }

const getGuardedFields = (built: Config): Record<string, Guarded> => {
  const found: Record<string, Guarded> = {}
  const walk = (fields: Field[]) => {
    for (const field of fields) {
      if (fieldAffectsData(field) || fieldIsPresentationalOnly(field)) {
        found[field.name] = field as Guarded
      } else if (fieldHasSubFields(field)) walk(field.fields)
    }
  }
  walk(built.collections![0]!.fields)
  return found
}

const asked = (user: unknown, id?: string) =>
  ({ id, req: createTestRequest(access, user) }) as never

beforeAll(() => {
  declareCapabilities(access, 'people', [
    { key: 'people.find', description: 'Find a person.' },
    { key: 'people.read', description: 'Read a person.' },
    { key: 'people.create', description: 'Create an account for a person.' },
  ])
  declareRoles(access, 'people', [
    {
      key: 'finder',
      label: 'Finder',
      description: 'Finds people.',
      grants: ['people.find'],
      requires: { twoFactor: false },
    },
    {
      key: 'creator',
      label: 'Creator',
      description: 'Creates accounts for people.',
      grants: ['people.create'],
      requires: { twoFactor: false },
    },
    {
      key: 'reader',
      label: 'Reader',
      description: 'Reads people.',
      grants: ['people.read'],
      requires: { twoFactor: false },
    },
  ])
})

describe('who reads an account that is not their own', () => {
  const built = config()
  const finder = { id: 'f', ...createTestUser('people:finder') }
  const reader = { id: 'r', ...createTestUser('people:reader') }
  const superuser = { id: 's', ...createTestUser('core:superuser') }
  const member = { id: 'm' }

  beforeAll(() => {
    // What `registerUsersAccess` writes, without the `pravaha()` it asks for.
    const { people } = access
    people.find.add('people.find')
    people.read.add('people.read')
    for (const field of ['email', 'phoneNumber']) people.findFields.add(field)
    people.create.add('people.create')
    for (const field of ['email', 'name']) people.createFields.add(field)
    applyUsersFieldAccess(built)
  })

  it('opens the collection to whoever finds people, and leaves everyone else their own document', () => {
    expect(canReadUsers(asked(null))).toBe(false)
    expect(canReadUsers(asked(member))).toEqual({ id: { equals: 'm' } })
    for (const user of [finder, reader, superuser]) {
      expect(canReadUsers(asked(user))).toBe(true)
    }
    expect(canFindOtherUsers(createTestRequest(access, reader))).toBe(true)
    expect(canReadOtherUsers(createTestRequest(access, finder))).toBe(false)
  })

  it('shows a finder the find fields and hides every other field, the one added later too', () => {
    const fields = getGuardedFields(built)
    for (const name of ['name', 'email', 'phoneNumber']) {
      expect(fields[name]!.access?.read, name).toBeUndefined()
    }
    for (const name of ['birthdate', 'timezone', 'nickname', 'addedLater']) {
      expect(fields[name]!.access?.read, name).toBe(canReadPersonField)
    }
    // Nothing to read on a button.
    expect(fields.resend!.access?.read).toBeUndefined()
  })

  it('reads a hidden field for the person themselves and whoever reads people, and for no finder', () => {
    expect(canReadPersonField(asked(member, 'm'))).toBe(true)
    expect(canReadPersonField(asked(member, 'someone-else'))).toBe(false)
    expect(canReadPersonField(asked(finder, 'someone-else'))).toBe(false)
    expect(canReadPersonField(asked(reader, 'someone-else'))).toBe(true)
    expect(canReadPersonField(asked(superuser, 'someone-else'))).toBe(true)
    // No document at hand (a `where`, the admin's columns) is somebody
    // else's record: a finder cannot filter by what they may not see.
    expect(canReadPersonField(asked(finder))).toBe(false)
    expect(canReadPersonField(asked(member))).toBe(false)
  })

  it('shows who made or changed an account to whoever reads people, never to its person', async () => {
    const fields = getGuardedFields(built)
    for (const name of ['createdBy', 'updatedBy']) {
      const read = fields[name]?.access?.read
      expect(read, name).toBeDefined()
      expect(await read!(asked(member, 'm')), name).toBe(false)
      expect(await read!(asked(finder, 'someone-else')), name).toBe(false)
      expect(await read!(asked(reader, 'someone-else')), name).toBe(true)
      expect(await read!(asked(superuser, 'm')), name).toBe(true)
    }
  })

  it('keeps a rule a field already had, which only narrows', async () => {
    const read = getGuardedFields(built).token!.access!.read!
    expect(await read(asked(superuser, 'someone-else'))).toBe(false)
    expect(await read(asked(member, 'm'))).toBe(false)
  })

  it('lets whoever creates accounts for people fill in the create fields, and nothing a module adds later', () => {
    const creator = { id: 'c', ...createTestUser('people:creator') }
    expect(canCreateUsers(asked(null))).toBe(false)
    for (const user of [member, finder, reader]) {
      expect(canCreateUsers(asked(user)), String(user.id)).toBe(false)
    }
    expect(canCreateUsers(asked(creator))).toBe(true)
    expect(canCreateUsers(asked(superuser))).toBe(true)

    const fields = getGuardedFields(built)
    for (const name of ['name', 'email']) {
      expect(fields[name]!.access?.create, name).toBeUndefined()
    }
    for (const name of ['birthdate', 'timezone', 'nickname', 'addedLater']) {
      expect(fields[name]!.access?.create, name).toBe(canCreatePersonField)
    }
    expect(canCreatePersonField(asked(creator))).toBe(false)
    expect(canCreatePersonField(asked(superuser))).toBe(true)
  })
})
