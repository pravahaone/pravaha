import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'
import { fieldAffectsData } from 'payload/shared'

import { getProfileOptions } from '@pravahaone/payload-profile'
import { getAuth } from '@pravahaone/payload-profile/auth'
import { hashToken } from '@pravahaone/shared/payload'

import config from '../../dev/profile.config'
import { getAccessRegistry, declareRoles } from '../../src/access'
import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'
import {
  getAccountNav,
  requirePravahaRegistry,
  getReservedPaths,
} from '../../src/plugin'
import {
  PROFILE_ACCOUNT_NAV,
  PROFILE_PATHS,
} from '../../src/plugin/adapters/profile'

/** The fields of `users` people may find, create or edit, sorted. */
const getPeopleFieldList = (
  list: 'createFields' | 'editFields' | 'findFields',
) => [...getAccessRegistry(payload).people[list]].sort()

/**
 * Core with the profile plugin, against a real database: what the platform
 * knows of it and how Pravaha's roles answer its permissions.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('profilePlugin() under pravaha()', () => {
  it('registers its describers', () => {
    const domains = requirePravahaRegistry(payload.config).describers.map(
      (describe) => describe(process.env).domain,
    )
    expect(domains).toEqual(
      expect.arrayContaining([
        'auth',
        'signup policy',
        'field encryption',
        'sms',
      ]),
    )
  })

  it("takes Pravaha's roles as the answer to the site's permissions", () => {
    const { manageUserRecords } = getProfileOptions(payload).access
    const asking = (user: unknown) => ({
      req: { payload, user: user as never },
    })
    const superuser = { grants: [{ role: 'core:superuser' }] }
    expect(manageUserRecords(asking(superuser))).toBe(true)
    expect(manageUserRecords(asking({ grants: [] }))).toBe(false)
    expect(manageUserRecords(asking({ id: 1 }))).toBe(false)
  })

  it('reserves its routes and registers its navigation', () => {
    const reserved = getReservedPaths(payload.config)
    for (const path of PROFILE_PATHS) {
      expect(reserved).toContainEqual([path, 'profile'])
    }
    const account = getAccountNav(payload.config, 'account')
    expect(account.map((entry) => entry.href)).toEqual(
      PROFILE_ACCOUNT_NAV.filter((entry) =>
        entry.placement.includes('account'),
      ).map((entry) => entry.href),
    )
    expect(account.every((entry) => entry.owner === 'profile')).toBe(true)
    expect(
      getAccountNav(payload.config, 'avatar').map((entry) => entry.href),
    ).toEqual(['/account'])
  })
})

describe('who reads a person', () => {
  const peopleStamp = Date.now().toString(36)
  const account = async (
    name: string,
    data: Record<string, unknown> = {},
    roles: string[] = [],
  ) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${name}-${peopleStamp}@example.test`,
        grants: roles.map((role) => ({ note: 'test', role })),
        name,
        password: 'int-test-password-1',
        ...data,
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })

  beforeAll(() => {
    // No role of this module only finds people: that is for the roles of
    // modules that attach records to them. One of the test's stands in.
    declareRoles(getAccessRegistry(payload), 'peopletest', [
      {
        key: 'finder',
        label: 'Finder',
        description: 'Finds people, for this test.',
        grants: ['profile.find'],
      },
    ])
  })

  it('declares the capabilities, the two roles, and what a finder is shown', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    for (const key of [
      'profile.find',
      'profile.readUsers',
      'profile.updateUsers',
      'profile.writeUserRecords',
      'profile.mergeUsers',
      'profile.manageUserRecords',
      'profile.manageCredentials',
      'profile.eraseUsers',
      'profile.memorializeUsers',
      'profile.reassignUserRecords',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('profile')
    }
    expect(getPeopleFieldList('findFields')).toEqual([
      'email',
      'name',
      'phoneNumber',
    ])
    expect(getPeopleFieldList('editFields')).toEqual(
      expect.arrayContaining(['addresses', 'name']),
    )
    expect(getPeopleFieldList('editFields')).not.toContain('email')

    const registrar = roles.get('profile:registrar')!.grants as string[]
    const administrator = roles.get('profile:administrator')!.grants as string[]
    expect(administrator).toEqual(expect.arrayContaining(registrar))
    expect(administrator).toContain('profile.manageUserRecords')
    expect(registrar).not.toContain('profile.manageUserRecords')
    // The superuser's alone: no role of this module bundles them.
    for (const key of [
      'profile.manageCredentials',
      'profile.eraseUsers',
      'profile.memorializeUsers',
      'profile.reassignUserRecords',
    ]) {
      expect(administrator, key).not.toContain(key)
    }
  })

  it('shows a finder a person’s name, email and phone, and nothing else of their record', async () => {
    const person = await account('found', { timezone: 'America/Chicago' })
    const finder = await account('finder', {}, ['peopletest:finder'])
    const seen = (await payload.findByID({
      collection: 'users',
      id: person.id,
      depth: 0,
      overrideAccess: false,
      user: finder as never,
    })) as unknown as Record<string, unknown>
    expect(seen.name).toBe('found')
    expect(seen.email).toBe(`found-${peopleStamp}@example.test`)
    const shown = Object.keys(seen).filter(
      (key) => seen[key] !== undefined && seen[key] !== null,
    )
    expect(shown.sort()).toEqual(
      expect.arrayContaining(['email', 'id', 'name']),
    )
    for (const hidden of ['publicId', 'timezone', 'twoFactorEnabled']) {
      expect(seen[hidden], hidden).toBeUndefined()
    }
    // A hidden array comes back empty, not absent: that is Payload's way.
    for (const hidden of ['addresses', 'emails', 'grants', 'phones']) {
      expect(seen[hidden] ?? [], hidden).toEqual([])
    }
    // Found by name, as a relationship picker does.
    const byName = await payload.find({
      collection: 'users',
      depth: 0,
      overrideAccess: false,
      user: finder as never,
      where: { name: { equals: 'found' } },
    })
    expect(byName.docs.map((doc) => doc.id)).toContain(person.id)
    // Not by what is hidden: Payload refuses the question.
    await expect(
      payload.find({
        collection: 'users',
        overrideAccess: false,
        user: finder as never,
        where: { timezone: { equals: 'America/Chicago' } },
      }),
    ).rejects.toThrow(/cannot be queried/)
  })

  it('shows a reader the record, and not who holds which role', async () => {
    const person = await account('read', { timezone: 'America/Chicago' }, [
      'peopletest:finder',
    ])
    const reader = await account('reader', {}, ['profile:registrar'])
    const seen = (await payload.findByID({
      collection: 'users',
      id: person.id,
      depth: 0,
      overrideAccess: false,
      user: reader as never,
    })) as unknown as Record<string, unknown>
    expect(seen.timezone).toBe('America/Chicago')
    expect(seen.publicId).toBeTruthy()
    expect(seen.grants ?? []).toEqual([])
  })

  it('leaves an account holder their own document, whole, and nobody else’s', async () => {
    const person = await account('own', { timezone: 'America/Chicago' })
    const other = await account('other')
    const own = (await payload.findByID({
      collection: 'users',
      id: person.id,
      depth: 0,
      overrideAccess: false,
      user: person as never,
    })) as unknown as Record<string, unknown>
    expect(own.timezone).toBe('America/Chicago')
    expect(own.publicId).toBeTruthy()
    const all = await payload.find({
      collection: 'users',
      depth: 0,
      overrideAccess: false,
      user: person as never,
    })
    expect(all.docs.map((doc) => doc.id)).toEqual([person.id])
    await expect(
      payload.findByID({
        collection: 'users',
        id: other.id,
        overrideAccess: false,
        user: person as never,
      }),
    ).rejects.toThrow()
  })
})

describe('who changes a person’s record, and keeps records about them', () => {
  const stamp = `${Date.now().toString(36)}w`
  const account = async (
    name: string,
    data: Record<string, unknown> = {},
    roles: string[] = [],
  ) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${name}-${stamp}@example.test`,
        grants: roles.map((role) => ({ note: 'test', role })),
        name,
        password: 'int-test-password-1',
        ...data,
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })
  const stored = async (id: number | string) =>
    (await payload.findByID({
      collection: 'users',
      id,
      depth: 0,
      overrideAccess: true,
    })) as unknown as Record<string, unknown>

  it('leaves the second factor to the identity holders', async () => {
    const owner = await account('flags')
    await payload.update({
      collection: 'users',
      id: owner.id,
      data: { twoFactorEnabled: true } as never,
      overrideAccess: false,
      user: owner as never,
    })
    const after = await stored(owner.id)
    expect(after.twoFactorEnabled).toBe(false)
  })

  it('lets a registrar cancel a merge request, and not confirm it, repoint it or read its tokens', async () => {
    const survivor = await account('merge-survivor')
    const loser = await account('merge-loser')
    const other = await account('merge-other')
    const registrar = await account('merge-registrar', {}, [
      'profile:registrar',
    ])
    const as = { overrideAccess: false, user: registrar as never }
    await expect(
      payload.create({
        collection: 'user-merge-requests',
        data: {
          loser: loser.id,
          loserEmailSnapshot: `l-${stamp}@example.test`,
          status: 'confirmed',
          survivor: survivor.id,
          survivorEmailSnapshot: `s-${stamp}@example.test`,
        } as never,
        ...as,
      }),
    ).rejects.toThrow()
    const request = await payload.create({
      collection: 'user-merge-requests',
      data: {
        loser: loser.id,
        loserEmailSnapshot: `l-${stamp}@example.test`,
        loserTokenHash: `lt-${stamp}`,
        survivor: survivor.id,
        survivorEmailSnapshot: `s-${stamp}@example.test`,
        survivorTokenHash: `st-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    await payload.update({
      collection: 'user-merge-requests',
      id: request.id,
      data: {
        loser: other.id,
        loserConfirmedAt: new Date().toISOString(),
        status: 'confirmed',
        survivorConfirmedAt: new Date().toISOString(),
      } as never,
      ...as,
    })
    const seen = (await payload.findByID({
      collection: 'user-merge-requests',
      depth: 0,
      id: request.id,
      ...as,
    })) as unknown as Record<string, unknown>
    expect(seen).toMatchObject({ loser: loser.id, status: 'pending' })
    expect(seen.loserConfirmedAt ?? null).toBeNull()
    expect(seen).not.toHaveProperty('loserTokenHash')
    expect(seen).not.toHaveProperty('survivorTokenHash')
    await payload.update({
      collection: 'user-merge-requests',
      id: request.id,
      data: { cancelledAt: new Date().toISOString(), status: 'cancelled' },
      ...as,
    })
    const cancelled = await payload.findByID({
      collection: 'user-merge-requests',
      depth: 0,
      id: request.id,
      overrideAccess: true,
    })
    expect(cancelled.status).toBe('cancelled')
  })

  it('lets a registrar correct what is on the edit list, and nothing that proves who the person is', async () => {
    const person = await account('corrected', {
      deviceTimezone: 'Europe/London',
    })
    const registrar = await account('registrar', {}, ['profile:registrar'])
    await payload.update({
      collection: 'users',
      id: person.id,
      data: {
        // On the list.
        timezone: 'America/Chicago',
        // Not on it: identity, and a field nobody listed. Payload drops a
        // field the writer may not write, so the save goes through without.
        emailVerified: true,
        deviceTimezone: 'Asia/Tokyo',
      } as never,
      overrideAccess: false,
      user: registrar as never,
    })
    const after = await stored(person.id)
    expect(after.timezone).toBe('America/Chicago')
    expect(after.emailVerified).toBeFalsy()
    expect(after.deviceTimezone).toBe('Europe/London')
  })

  it('leaves everyone else their own record to change, and nobody else’s', async () => {
    const person = await account('untouched')
    const finder = await account('finder-only', {}, ['peopletest:finder'])
    for (const user of [finder, await account('member')]) {
      await expect(
        payload.update({
          collection: 'users',
          id: person.id,
          data: { timezone: 'Europe/Paris' } as never,
          overrideAccess: false,
          user: user as never,
        }),
      ).rejects.toThrow()
    }
    // Their own, as before, fields nobody listed for an editor included.
    await payload.update({
      collection: 'users',
      id: person.id,
      data: { deviceTimezone: 'Asia/Tokyo', timezone: 'Europe/Paris' } as never,
      overrideAccess: false,
      user: person as never,
    })
    const after = await stored(person.id)
    expect(after.deviceTimezone).toBe('Asia/Tokyo')
    expect(after.timezone).toBe('Europe/Paris')
  })

  it('keeps notes and the journal for whoever keeps records, and from a job elsewhere', async () => {
    const person = await account('noted')
    const registrar = await account('notes-registrar', {}, [
      'profile:registrar',
    ])
    const colleague = await account('notes-colleague', {}, [
      'profile:registrar',
    ])
    const administrator = await account('notes-admin', {}, [
      'profile:administrator',
    ])
    const finder = await account('notes-finder', {}, ['peopletest:finder'])

    const note = await payload.create({
      collection: 'user-notes',
      data: {
        // The forgery attempt: the author is whoever is signed in.
        createdBy: { relationTo: 'users', value: colleague.id },
        body: 'Phoned to change address.',
        user: person.id,
        visibleToSubject: false,
      } as never,
      depth: 0,
      overrideAccess: false,
      user: registrar as never,
    })
    expect(note.createdBy).toEqual({ relationTo: 'users', value: registrar.id })

    const readBy = async (user: unknown) =>
      (
        await payload.find({
          collection: 'user-notes',
          overrideAccess: false,
          user: user as never,
          where: { id: { equals: note.id } },
        })
      ).totalDocs
    expect(await readBy(colleague)).toBe(1)
    // A panel role whose job is elsewhere, and the subject of a note that
    // is not flagged for them: neither reads it.
    expect(await readBy(finder)).toBe(0)
    expect(await readBy(person)).toBe(0)

    const change = (user: unknown) =>
      payload.update({
        collection: 'user-notes',
        id: note.id,
        data: { body: 'Rewritten.' } as never,
        overrideAccess: false,
        user: user as never,
      })
    // A colleague's note is not theirs to rewrite; the administrator's it is.
    await expect(change(colleague)).rejects.toThrow()
    await expect(change(finder)).rejects.toThrow()
    expect((await change(administrator)).body).toBe('Rewritten.')

    const remove = (user: unknown) =>
      payload.delete({
        collection: 'user-notes',
        id: note.id,
        overrideAccess: false,
        user: user as never,
      })
    await expect(remove(registrar)).rejects.toThrow(/not allowed/)
    await remove(administrator)

    await payload.create({
      collection: 'user-journal',
      data: { event: 'restored', user: person.id } as never,
      overrideAccess: true,
    })
    const getJournalEntries = (user: unknown) =>
      payload.find({
        collection: 'user-journal',
        overrideAccess: false,
        user: user as never,
        where: { user: { equals: person.id } },
      })
    expect((await getJournalEntries(registrar)).totalDocs).toBeGreaterThan(0)
    await expect(getJournalEntries(finder)).rejects.toThrow(/not allowed/)
    await expect(getJournalEntries(person)).rejects.toThrow(/not allowed/)
  })

  it('names who acted with Payload’s stamp, keeps it through the erase path’s scrub, and names nobody for a mailed link', async () => {
    const person = await account('journaled')
    const registrar = await account('journal-registrar', {}, [
      'profile:registrar',
    ])
    const colleague = await account('journal-colleague', {}, [
      'profile:registrar',
    ])
    const bystander = await account('journal-bystander')
    const asStamp = (user: { id: unknown }) => ({
      relationTo: 'users',
      value: user.id,
    })

    // A person's entry is stamped with whoever wrote it, and a name sent
    // with it is refused.
    const entry = await payload.create({
      collection: 'user-journal',
      data: {
        createdBy: asStamp(colleague),
        detail: 'Closure requested by phone.',
        event: 'other',
        user: person.id,
      } as never,
      depth: 0,
      overrideAccess: false,
      user: registrar as never,
    })
    expect(entry.createdBy).toEqual(asStamp(registrar))
    const { config: journalConfig } = payload.collections['user-journal']!
    expect(journalConfig.admin.defaultColumns).toContain('createdBy')
    const shown = journalConfig.fields.find(
      (field) => fieldAffectsData(field) && field.name === 'createdBy',
    )
    expect((shown?.admin as { hidden?: boolean } | undefined)?.hidden).toBe(
      false,
    )

    // The erase path's scrub, as it writes it: the act stays attributed,
    // and the scrub is attributed to whoever erased.
    const scrubbed = await payload.update({
      collection: 'user-journal',
      id: entry.id,
      data: { detail: null, detailErased: true } as never,
      depth: 0,
      overrideAccess: true,
      req: await createPayloadRequest({
        payload,
        user: { ...colleague, collection: 'users' } as never,
      }),
    })
    expect(scrubbed.createdBy).toEqual(asStamp(registrar))
    expect(scrubbed.updatedBy).toEqual(asStamp(colleague))

    // A mailed link opened in a browser where someone else is signed in. A
    // write from that request is stamped with them, which is why the
    // endpoint sends the stamps empty.
    const req = await createPayloadRequest({
      payload,
      user: { ...bystander, collection: 'users' } as never,
    })
    const control = await payload.create({
      collection: 'user-journal',
      data: { event: 'other', user: person.id } as never,
      depth: 0,
      overrideAccess: true,
      req,
    })
    expect(control.createdBy).toEqual(asStamp(bystander))

    const token = `journal-link-${stamp}`
    await payload.create({
      collection: 'pending-email-links',
      data: {
        address: `journaled-second-${stamp}@example.test`,
        owner: person.id,
        tokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        tokenHash: hashToken(token),
      } as never,
      overrideAccess: true,
    })
    const confirm = (payload.collections.users!.config.endpoints || []).find(
      ({ path }) => path === '/confirm-add-email',
    )
    if (!confirm) throw new Error('No /confirm-add-email endpoint')
    Object.assign(req, { data: { token } })
    expect(((await confirm.handler(req)) as Response).status).toBe(200)

    const { docs } = await payload.find({
      collection: 'user-journal',
      depth: 0,
      overrideAccess: true,
      where: {
        and: [
          { user: { equals: person.id } },
          { event: { equals: 'email-added' } },
        ],
      },
    })
    expect(docs).toHaveLength(1)
    expect(docs[0]!.createdBy ?? null).toBeNull()
    expect(docs[0]!.updatedBy ?? null).toBeNull()
  })
})

describe('a closed account', () => {
  const stamp = `${Date.now().toString(36)}r`
  const account = (name: string, roles: string[] = []) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${name}-${stamp}@example.test`,
        grants: roles.map((role) => ({ note: 'test', role })),
        name,
        password: 'int-test-password-1',
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })

  it('is restored from the trash only by whoever manages credentials, and journaled', async () => {
    const person = await account('restored')
    await payload.update({
      collection: 'users',
      id: person.id,
      data: { deletedAt: new Date().toISOString() } as never,
      overrideAccess: true,
    })
    const restore = (user: object) =>
      payload.update({
        collection: 'users',
        id: person.id,
        data: { deletedAt: null } as never,
        overrideAccess: false,
        trash: true,
        user: user as never,
      })
    const registrar = await account('restorer', ['profile:registrar'])
    await expect(restore(registrar)).rejects.toThrow()
    const superuser = await account('restorer-super', ['core:superuser'])
    await restore(superuser)
    const after = await payload.findByID({
      collection: 'users',
      id: person.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(after.deletedAt ?? null).toBeNull()
    const journal = await payload.find({
      collection: 'user-journal',
      depth: 0,
      overrideAccess: true,
      where: {
        and: [
          { user: { equals: person.id } },
          { event: { equals: 'restored' } },
        ],
      },
    })
    expect(journal.docs).toHaveLength(1)
    expect(journal.docs[0]!.createdBy).toMatchObject({ value: superuser.id })
  })
})

describe('who creates an account for someone', () => {
  const stamp = `${Date.now().toString(36)}c`
  const account = async (name: string, roles: string[] = []) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${name}-${stamp}@example.test`,
        grants: roles.map((role) => ({ note: 'test', role })),
        name,
        password: 'int-test-password-1',
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })
  const createAs = (user: unknown, data: Record<string, unknown>) =>
    payload.create({
      collection: 'users',
      data: data as never,
      overrideAccess: false,
      user: user as never,
    }) as unknown as Promise<Record<string, unknown>>

  it('is the people administrator’s, and not the registrar’s', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    expect(capabilities.get('profile.create')?.module).toBe('profile')
    expect(roles.get('profile:administrator')!.grants).toContain(
      'profile.create',
    )
    expect(roles.get('profile:registrar')!.grants).not.toContain(
      'profile.create',
    )
    expect(getPeopleFieldList('createFields')).toEqual(
      expect.arrayContaining(['addresses', 'email', 'givenName']),
    )
    expect(getPeopleFieldList('createFields')).not.toContain('emailVerified')
    expect(getPeopleFieldList('createFields')).not.toContain('grants')
  })

  it('stores the address as every other is, unverified, with a handle, and drops what is not on the list', async () => {
    const administrator = await account('creator', ['profile:administrator'])
    const created = await createAs(administrator, {
      email: `  New.Donor-${stamp}@Example.TEST `,
      emailVerified: true,
      familyName: 'Donor',
      givenName: 'New',
      grants: [{ note: 'test', role: 'profile:administrator' }],
      theme: 'dark',
    })
    const after = (await payload.findByID({
      collection: 'users',
      id: created.id as number,
      depth: 0,
      overrideAccess: true,
    })) as unknown as Record<string, unknown>
    expect(after.email).toBe(`new.donor-${stamp}@example.test`)
    expect(after.emailVerified).toBeFalsy()
    // Unverified, so not in the registry of verified addresses.
    expect(after.emails ?? []).toEqual([])
    expect(after.name).toBe('New Donor')
    expect(after.grants ?? []).toEqual([])
    expect(after.theme).not.toBe('dark')
  })

  it('refuses the registrar, whoever only finds people, and a member', async () => {
    declareRoles(getAccessRegistry(payload), 'createtest', [
      {
        key: 'finder',
        label: 'Finder',
        description: 'Finds people, for this test.',
        grants: ['profile.find'],
      },
    ])
    for (const user of [
      await account('no-registrar', ['profile:registrar']),
      await account('no-finder', ['createtest:finder']),
      await account('no-member'),
    ]) {
      await expect(
        createAs(user, { email: `refused-${stamp}@example.test` }),
      ).rejects.toThrow(/not allowed/)
    }
  })

  it('refuses an address any profile already holds, a verified secondary included', async () => {
    const administrator = await account('creator-two', [
      'profile:administrator',
    ])
    const holder = await account('holder')
    const secondary = `second-${stamp}@example.test`
    await payload.update({
      collection: 'users',
      id: holder.id,
      data: {
        emails: [
          { address: holder.email, isPrimary: true },
          { address: secondary, isPrimary: false },
        ],
      } as never,
      overrideAccess: true,
    })
    await expect(
      createAs(administrator, { email: secondary.toUpperCase() }),
    ).rejects.toThrow(/already holds/)
    // Another account's primary, verified or not: the column is unique.
    await expect(
      createAs(administrator, { email: holder.email }),
    ).rejects.toThrow()
  })
})

describe('a person’s tiers', () => {
  const stamp = `${Date.now().toString(36)}t`
  const account = async (
    name: string,
    data: Record<string, unknown> = {},
    roles: string[] = [],
  ) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${name}-${stamp}@example.test`,
        grants: roles.map((role) => ({ note: 'test', role })),
        name,
        password: 'int-test-password-1',
        ...data,
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })
  const getTiers = async (id: number | string) =>
    (
      (await payload.findByID({
        collection: 'users',
        id,
        depth: 0,
        overrideAccess: true,
        // An erased account is in the trash.
        trash: true,
      })) as unknown as { tiers?: string[] }
    ).tiers
  const setAs = (user: unknown, id: number | string, tiers: string[]) =>
    payload.update({
      collection: 'users',
      id,
      data: { tiers } as never,
      overrideAccess: false,
      user: user as never,
    })

  beforeAll(() => {
    declareRoles(getAccessRegistry(payload), 'tierstest', [
      {
        key: 'finder',
        label: 'Finder',
        description: 'Finds people, for this test.',
        grants: ['profile.find'],
      },
    ])
  })

  it('are an edit field, and on the privacy policy where the site lists any', () => {
    expect(getPeopleFieldList('editFields')).toContain('tiers')
    expect(getPeopleFieldList('findFields')).not.toContain('tiers')
  })

  it('are set by a registrar, stored with the tiers each implies, and journaled with who set them', async () => {
    const person = await account('held')
    const registrar = await account('tier-registrar', {}, ['profile:registrar'])
    await setAs(registrar, person.id, ['coordinator'])
    expect(await getTiers(person.id)).toEqual(['volunteer', 'coordinator'])

    const { docs } = await payload.find({
      collection: 'user-journal',
      depth: 0,
      overrideAccess: true,
      where: {
        and: [
          { user: { equals: person.id } },
          { event: { equals: 'tiers-changed' } },
        ],
      },
    })
    expect(docs).toHaveLength(1)
    const [entry] = docs as unknown as {
      createdBy?: { value?: unknown } | unknown
      detail?: string
    }[]
    expect(entry!.detail).toBe('Tiers now volunteer, coordinator (were none).')
    expect(JSON.stringify(entry!.createdBy)).toContain(String(registrar.id))

    // Taking the parent from a coordinator does nothing: the child brings it.
    await setAs(registrar, person.id, ['coordinator'])
    expect(await getTiers(person.id)).toEqual(['volunteer', 'coordinator'])
    // Taking the child keeps the parent.
    await setAs(registrar, person.id, ['volunteer'])
    expect(await getTiers(person.id)).toEqual(['volunteer'])

    // A query for the parent finds the child's holders, with no helper.
    const coordinator = await account('coord')
    await setAs(registrar, coordinator.id, ['coordinator', 'member'])
    const found = await payload.find({
      collection: 'users',
      depth: 0,
      overrideAccess: false,
      user: registrar as never,
      where: {
        and: [{ tiers: { in: ['volunteer'] } }, { email: { like: stamp } }],
      },
    })
    expect(found.docs.map((doc) => doc.id).sort()).toEqual(
      [person.id, coordinator.id].sort(),
    )
  })

  it('are never the person’s own to set, by Payload or by Better Auth', async () => {
    const owner = await account('self', { tiers: ['member'] })
    await setAs(owner, owner.id, ['coordinator'])
    expect(await getTiers(owner.id)).toEqual(['member'])
    // Read as their own.
    const own = (await payload.findByID({
      collection: 'users',
      id: owner.id,
      depth: 0,
      overrideAccess: false,
      user: owner as never,
    })) as unknown as { tiers?: string[] }
    expect(own.tiers).toEqual(['member'])

    const auth = getAuth(payload)
    const email = `ba-${stamp}@example.test`
    const password = 'int-test-password-1'
    await auth.api
      .signUpEmail({
        body: { email, name: 'Signs Up', password, tiers: ['member'] } as never,
      })
      .catch(() => null)
    const person = (
      await payload.find({
        collection: 'users',
        depth: 0,
        overrideAccess: true,
        where: { email: { equals: email } },
      })
    ).docs[0]!
    expect(await getTiers(person.id)).toEqual([])
    await payload.update({
      collection: 'users',
      data: { emailVerified: true } as never,
      id: person.id,
      overrideAccess: true,
    })
    const signedIn = await auth.api.signInEmail({
      body: { email, password },
      returnHeaders: true,
    })
    const cookie = signedIn.headers
      .getSetCookie()
      .map((each) => each.split(';')[0])
      .join('; ')
    await auth.api
      .updateUser({
        body: { name: 'Signs Up', tiers: ['coordinator'] } as never,
        headers: new Headers({ cookie }),
      })
      .catch(() => null)
    expect(await getTiers(person.id)).toEqual([])
  })

  it('are hidden from a finder and from anyone signed out, who cannot filter by them either', async () => {
    const person = await account('hidden', { tiers: ['member'] })
    const finder = await account('tier-finder', {}, ['tierstest:finder'])
    const seen = (await payload.findByID({
      collection: 'users',
      id: person.id,
      depth: 0,
      overrideAccess: false,
      user: finder as never,
    })) as unknown as { name?: string; tiers?: string[] }
    expect(seen.name).toBe('hidden')
    expect(seen.tiers ?? []).toEqual([])
    await expect(
      payload.find({
        collection: 'users',
        overrideAccess: false,
        user: finder as never,
        where: { tiers: { in: ['member'] } },
      }),
    ).rejects.toThrow(/cannot be queried/)
    await expect(
      payload.find({
        collection: 'users',
        overrideAccess: false,
        where: { tiers: { in: ['member'] } },
      }),
    ).rejects.toThrow()
    await expect(
      payload.findByID({
        collection: 'users',
        id: person.id,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('are cleared by an erasure, which journals no change of tiers', async () => {
    const person = await account('erased', { tiers: ['coordinator'] })
    const superuser = await account('tier-eraser', {}, ['core:superuser'])
    const changes = async () =>
      (
        await payload.count({
          collection: 'user-journal',
          overrideAccess: true,
          where: {
            and: [
              { user: { equals: person.id } },
              { event: { equals: 'tiers-changed' } },
            ],
          },
        })
      ).totalDocs
    // The account made with tiers stores them closed upward, and journals them.
    expect(await getTiers(person.id)).toEqual(['volunteer', 'coordinator'])
    expect(await changes()).toBe(1)
    const eraseEndpoint = (
      payload.collections.users!.config.endpoints || []
    ).find((candidate) => candidate.path === '/:id/erase')!
    const req = await createPayloadRequest({
      payload,
      user: { ...superuser, collection: 'users' } as never,
    })
    req.routeParams = { id: String(person.id) }
    const response = (await eraseEndpoint.handler(req)) as Response
    expect(response.status).toBe(200)
    expect(await getTiers(person.id)).toEqual([])
    expect(await changes()).toBe(1)
  })
})
