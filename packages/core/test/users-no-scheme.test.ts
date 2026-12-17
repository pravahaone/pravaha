import { describe, expect, it } from 'vitest'

import type { CollectionConfig, Config, Field } from 'payload'
import { fieldAffectsData, fieldHasSubFields } from 'payload/shared'

import { createTestAccessRegistry } from '../src/access/testing'
import { defineConfig } from '../src/config'
import { endGrantsOnClosure } from '../src/plugin/adapters/record-grant-changes'
import { createRegistry } from '../src/plugin/registry'
import { extendUsersCollection } from '../src/users/platform-users'

/** Every data field's name, at any depth. */
const getNames = (fields: Field[]): string[] =>
  fields.flatMap((field) => [
    ...(fieldAffectsData(field) ? [field.name] : []),
    ...(fieldHasSubFields(field) ? getNames(field.fields) : []),
  ])

describe('light or dark, which belongs to the device', () => {
  it('is no field of an account', () => {
    const config = {
      collections: [{ slug: 'users', auth: true, fields: [] }],
    } as unknown as Config
    createRegistry(
      config,
      defineConfig({
        site: {
          defaultLocale: 'en',
          locales: [{ code: 'en', label: 'English' }],
          timezone: 'UTC',
        },
      }),
    ).access = createTestAccessRegistry()
    extendUsersCollection(config)
    const users = config.collections![0] as CollectionConfig
    expect(getNames(users.fields)).not.toContain('theme')
  })

  it('is nothing an erasure clears', () => {
    const data = endGrantsOnClosure({
      data: { erasedAt: 'now', grants: [{ role: 'core:superuser' }] },
      originalDoc: {},
      req: { context: {} },
    } as never) as Record<string, unknown>
    expect(data).not.toHaveProperty('theme')
  })
})
