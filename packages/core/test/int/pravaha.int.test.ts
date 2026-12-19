import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  createPayloadRequest,
  getLocalI18n,
  getPayload,
  type Payload,
} from 'payload'

import config from '../../dev/payload.config'
import {
  getAccessRegistry,
  declareRoles,
  hasCapability,
} from '../../src/access'
import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'
import { getPolicy, requirePravahaRegistry } from '../../src/plugin'
import { bootstrapAdmins, GRANT_SUPERUSER_CONTEXT } from '../../src/users/users'

/**
 * Core composed on its own, against a real database: what `pravaha()`
 * installs and how the users base behaves on a fresh install.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
  await payload.delete({
    collection: 'users',
    where: { id: { exists: true } },
    overrideAccess: true,
  })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('pravaha()', () => {
  it('installs the users base, the media library and the site identity', () => {
    expect(payload.collections.users).toBeDefined()
    expect(payload.collections.media).toBeDefined()
    expect(payload.globals.config.map((global) => global.slug)).toContain(
      'site-identity',
    )
    expect(payload.config.admin.user).toBe('users')
  })

  it('keeps accounts and media unversioned, and the site identity versioned', () => {
    // Payload 4 versions collections by default; these must opt out or a
    // site on migrations gets an insert into a versions table it never created.
    expect(payload.collections.users!.config.versions).toBeFalsy()
    expect(payload.collections.media!.config.versions).toBeFalsy()
    expect(
      payload.globals.config.find((global) => global.slug === 'site-identity')!
        .versions,
    ).toEqual({ drafts: false, max: 50 })
  })

  it('gives the legal documents no contact address where the configuration names none', () => {
    expect(getPolicy(payload).values.has('contactEmail')).toBe(false)
  })

  it('derives content localization from pravaha.config.ts', () => {
    const localization = payload.config.localization
    expect(localization && localization.localeCodes).toEqual(['en', 'es'])
    expect(localization && localization.defaultLocale).toBe('en')
  })

  it('keeps time in the zone pravaha.config.ts names, offered where Payload’s list lacks it', () => {
    const timezones = payload.config.admin.timezones
    expect(timezones?.defaultTimezone).toBe('UTC')
    expect(timezones?.supportedTimezones).toContainEqual({
      label: 'UTC',
      value: 'UTC',
    })
    expect(timezones?.supportedTimezones).toContainEqual(
      expect.objectContaining({ value: 'America/Chicago' }),
    )
  })

  it('registers the platform CLI commands and the boot report', () => {
    const commands = payload.config.cli && payload.config.cli.commands
    expect(Object.keys(commands ?? {})).toEqual(
      expect.arrayContaining([
        'config:show',
        'migrate:check',
        'routes:check',
        'types:check',
        'users:grant-role',
        'users:list',
      ]),
    )
    expect(
      requirePravahaRegistry(payload.config).describers.map(
        (describe) => describe(process.env).domain,
      ),
    ).toContain('platform')
  })

  it('words its own panel components from the `core` namespace, nested keys by their dotted path', async () => {
    const i18n = await getLocalI18n({ config: payload.config, language: 'en' })
    const t = i18n.t as (key: string, vars?: object) => string
    expect(t('core:roles.roles')).toBe('Roles')
    expect(t('core:grants.until', { day: '2026-12-31' })).toBe(
      ' · until 2026-12-31',
    )
  })
})

describe('users base', () => {
  it('gives a new account no role, and grants the named bootstrap admins the superuser on boot, once', async () => {
    const first = await payload.create({
      collection: 'users',
      data: { email: 'first@example.org', password: 'first-password-1' },
      overrideAccess: true,
    })
    expect(first.grants ?? []).toEqual([])

    const second = await payload.create({
      collection: 'users',
      data: { email: 'second@example.org', password: 'second-password-1' },
      overrideAccess: true,
    })
    expect(second.grants ?? []).toEqual([])

    process.env.BOOTSTRAP_ADMIN_EMAILS = 'second@example.org'
    try {
      await bootstrapAdmins(payload)
      // Every boot runs it; the grant is made once.
      await bootstrapAdmins(payload)
    } finally {
      delete process.env.BOOTSTRAP_ADMIN_EMAILS
    }
    const promoted = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: second.id,
      overrideAccess: true,
    })
    expect(promoted.grants).toHaveLength(1)
    expect(promoted.grants?.[0]).toMatchObject({
      note: 'BOOTSTRAP_ADMIN_EMAILS',
      role: 'core:superuser',
    })
    expect(promoted.grants?.[0]?.grantedAt).toBeTruthy()
    expect(
      hasCapability(getAccessRegistry(payload), promoted, 'core.assignRoles'),
    ).toBe(true)
    const untouched = await payload.findByID({
      collection: 'users',
      id: first.id,
      overrideAccess: true,
    })
    expect(untouched.grants ?? []).toEqual([])
    expect(
      hasCapability(getAccessRegistry(payload), untouched, 'core.panel'),
    ).toBe(false)
  })

  it('refuses the superuser’s role to a write that does not come from a shell, a role nobody declares, and keeps a saved grant’s role and stamps', async () => {
    const someone = await payload.create({
      collection: 'users',
      data: { email: 'granted@example.org', password: 'granted-password-1' },
      overrideAccess: true,
    })
    await expect(
      payload.update({
        collection: 'users',
        id: someone.id,
        data: { grants: [{ role: 'core:superuser' }] },
        overrideAccess: true,
      }),
    ).rejects.toThrow(/from a shell/)
    await expect(
      payload.update({
        collection: 'users',
        id: someone.id,
        data: { grants: [{ role: 'core:nobody' }] },
        overrideAccess: true,
      }),
    ).rejects.toThrow(/not a role this site declares/)

    const granted = await payload.update({
      collection: 'users',
      id: someone.id,
      data: { grants: [{ role: 'core:superuser' }] },
      context: { [GRANT_SUPERUSER_CONTEXT]: true },
      overrideAccess: true,
    })
    const row = granted.grants?.[0]
    expect(row?.grantedAt).toBeTruthy()

    // A saved row's end date and note are the form's; its role and stamps are not.
    const edited = await payload.update({
      collection: 'users',
      id: someone.id,
      data: {
        grants: [
          {
            grantedAt: '2001-01-01T00:00:00.000Z',
            id: row?.id,
            note: 'until the handover',
            role: 'core:other',
            until: '2030-01-01T00:00:00.000Z',
          },
        ],
      },
      overrideAccess: true,
    })
    expect(edited.grants?.[0]).toMatchObject({
      grantedAt: row?.grantedAt,
      note: 'until the handover',
      role: 'core:superuser',
      until: '2030-01-01T00:00:00.000Z',
    })
  })

  it('stamps a publicId derived from the id after insert', async () => {
    const user = await payload.create({
      collection: 'users',
      data: { email: 'third@example.org', password: 'third-password-1' },
      overrideAccess: true,
    })
    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(stored.publicId).toMatch(/^[0-9A-F]{16}$/)
  })
})

describe('core’s own records, by capability', () => {
  const account = (name: string, role?: string) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${name}-${Date.now()}@example.test`,
        grants: role ? [{ note: 'test', role }] : [],
        password: 'int-test-password-1',
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })

  /** An uploader, whose capability is core's, and a keeper of the library and the site identity. */
  const declareTestRoles = () =>
    declareRoles(getAccessRegistry(payload), 'mediatest', [
      {
        key: 'uploader',
        label: 'Uploader',
        description: 'Adds files, for this test.',
        grants: ['media.upload'],
        requires: { twoFactor: false },
      },
      {
        key: 'keeper',
        label: 'Keeper',
        description:
          'Keeps the library and the site’s identity, for this test.',
        grants: ['media.manage', 'core.siteIdentity'],
        requires: { twoFactor: false },
      },
    ])

  it('lets whoever attaches images add one and change their own, and only media.manage change any or remove one', async () => {
    declareTestRoles()
    const uploader = await account('uploader', 'mediatest:uploader')
    const keeper = await account('keeper', 'mediatest:keeper')
    const member = await account('media-member')
    const access = payload.collections.media!.config.access
    // Payload wraps a collection's access and reads the request.
    const asked = async (user: unknown) =>
      ({
        req: await createPayloadRequest({ user: user as never, payload }),
      }) as never
    expect(await access.create!(await asked(uploader))).toBe(true)
    expect(await access.create!(await asked(keeper))).toBe(true)
    expect(await access.create!(await asked(member))).toBe(false)
    // An uploader changes the files they added, by Payload's stamp.
    expect(await access.update!(await asked(uploader))).toEqual({
      'createdBy.value': { equals: uploader.id },
    })
    expect(await access.update!(await asked(member))).toBe(false)
    expect(await access.delete!(await asked(uploader))).toBe(false)
    for (const act of ['update', 'delete'] as const) {
      expect(await access[act]!(await asked(keeper)), act).toBe(true)
    }

    // The site's identity is `core.siteIdentity`'s.
    await expect(
      payload.updateGlobal({
        slug: 'site-identity',
        data: { siteName: 'Renamed' } as never,
        overrideAccess: false,
        user: uploader as never,
      }),
    ).rejects.toThrow(/not allowed/)
    await payload.updateGlobal({
      slug: 'site-identity',
      data: { siteName: 'Renamed' } as never,
      overrideAccess: false,
      user: keeper as never,
    })
  })

  it('keeps each change to the site identity as a version, which only whoever keeps the identity reads', async () => {
    declareTestRoles()
    const uploader = await account('versions-uploader', 'mediatest:uploader')
    const keeper = await account('versions-keeper', 'mediatest:keeper')
    const count = async () =>
      (
        await payload.findGlobalVersions({
          slug: 'site-identity',
          overrideAccess: true,
        })
      ).totalDocs
    const before = await count()
    await payload.updateGlobal({
      slug: 'site-identity',
      data: { siteName: 'Kept as a version' } as never,
      overrideAccess: false,
      user: keeper as never,
    })
    expect(await count()).toBe(before + 1)
    const { docs } = await payload.findGlobalVersions({
      slug: 'site-identity',
      overrideAccess: false,
      sort: '-updatedAt',
      user: keeper as never,
    })
    expect((docs[0]!.version as { siteName?: string }).siteName).toBe(
      'Kept as a version',
    )
    // A visitor, and an account with another core capability that
    // deny-by-default access lets through to the global's own rule.
    for (const user of [undefined, uploader]) {
      await expect(
        payload.findGlobalVersions({
          slug: 'site-identity',
          overrideAccess: false,
          user: user as never,
        }),
      ).rejects.toThrow(/not allowed/)
    }
  })

  it('keeps running jobs and removing accounts to capabilities no role carries', async () => {
    for (const key of ['core.runJobs', 'core.removeAccounts']) {
      expect(
        getAccessRegistry(payload).capabilities.get(key)?.module,
        key,
      ).toBe('core')
      for (const role of getAccessRegistry(payload).roles.values()) {
        if (role.grants === '*') continue
        expect(role.grants, `${role.key} ${key}`).not.toContain(key)
      }
    }
    const member = await account('removed')
    const other = await account('remover')
    await expect(
      payload.delete({
        collection: 'users',
        id: member.id,
        overrideAccess: false,
        user: other as never,
      }),
    ).rejects.toThrow(/not allowed/)
  })
})

describe("Payload's on-demand validation", () => {
  it('follows the update rule of deny-by-default access: whoever may change a document may check a change, and nobody else', async () => {
    const superuser = await payload.create({
      collection: 'users',
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      data: {
        email: `validator-${Date.now().toString(36)}@example.test`,
        grants: [{ note: 'test', role: 'core:superuser' }],
        name: 'Validator',
        password: 'int-test-password-1',
      } as never,
      overrideAccess: true,
    })
    const member = await payload.create({
      collection: 'users',
      data: {
        email: `validate-member-${Date.now().toString(36)}@example.test`,
        grants: [],
        password: 'int-test-password-1',
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })
    for (const [user, allowed] of [
      [{ ...superuser, collection: 'users' }, true],
      [{ ...member, collection: 'users' }, false],
    ] as const) {
      const collection = payload.validate({
        collection: 'media-folders',
        data: { name: 'Checked' } as never,
        overrideAccess: false,
        user: user as never,
      })
      const global = payload.validateGlobal({
        data: { siteName: 'Checked' } as never,
        overrideAccess: false,
        slug: 'site-identity',
        user: user as never,
      })
      if (allowed) {
        expect(await collection).toMatchObject({ valid: true })
        expect(await global).toMatchObject({ valid: true })
      } else {
        await expect(collection).rejects.toThrow(/not allowed/)
        await expect(global).rejects.toThrow(/not allowed/)
      }
    }
  })
})
