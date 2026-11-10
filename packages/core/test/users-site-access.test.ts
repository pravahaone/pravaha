import { describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import { accessForTests, userWith } from '../src/access/testing'
import { defineConfig } from '../src/config'
import { createRegistry } from '../src/plugin/registry'
import { withPlatformUsers } from '../src/users/base'

const access = accessForTests()
const superuser = { ...userWith('core:superuser'), id: 1 }

/** A site's own users collection, with Payload's usual panel gate. */
const siteUsers = () => {
  const config = {
    collections: [
      {
        slug: 'users',
        access: {
          admin: ({ req }: { req: { user?: { isStaff?: boolean } } }) =>
            req.user?.isStaff === true,
          read: () => ({ archived: { not_equals: true } }),
        },
        auth: true,
        fields: [],
      },
    ],
  } as unknown as Config
  const registry = createRegistry(
    config,
    defineConfig({
      site: {
        defaultLocale: 'en',
        locales: [{ code: 'en', label: 'English' }],
        timeZone: 'UTC',
      },
    }),
  )
  registry.access = access
  withPlatformUsers(config)
  return config.collections![0]!.access!
}

const args = (user: unknown) =>
  ({
    req: { payload: { config: { custom: { pravaha: { access } } } }, user },
  }) as never

describe('a site’s own users access beside the platform’s', () => {
  it('still applies the site’s rule, which can only narrow', async () => {
    const users = siteUsers()
    // The superuser may open the panel, but this site also asks for staff.
    expect(await users.admin!(args({ ...superuser, isStaff: false }))).toBe(
      false,
    )
    expect(await users.admin!(args({ ...superuser, isStaff: true }))).toBe(true)
    expect(await users.read!(args(superuser))).toEqual({
      archived: { not_equals: true },
    })
  })
})

describe('a users collection with no access rules of its own', () => {
  it('keeps the platform’s own rules, which the access check traces', async () => {
    const { bothAllow } = await import('../src/access/both-allow')
    const ours = () => true
    expect(bothAllow(undefined, ours)).toBe(ours)
  })
})
