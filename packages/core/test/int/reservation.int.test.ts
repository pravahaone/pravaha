import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import {
  getListableEntry,
  getSearchableRegistrations,
} from '@pravahaone/payload-content/registries'
import { getCollectionListingItems } from '@pravahaone/payload-content/server/listing'
import { RESERVATION_PATHS } from '@pravahaone/payload-reservation'

import config from '../../dev/reservation.config'
import {
  getAccessRegistry,
  getCapabilityScope,
  getAccessDeclaration,
  hasCapabilityInModule,
} from '../../src/access'
import { grantRole, revokeRole } from '../../src/cli/users'
import {
  getAccountNav,
  getLivePolicyFeatures,
  requirePravahaRegistry,
  getReservedPaths,
} from '../../src/plugin'

/**
 * The reservation plugin under `pravaha()`: what the platform registers for
 * it, which the plugin tells it none of.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('reservationPlugin() under pravaha()', () => {
  it('declares the capabilities and roles', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    for (const key of [
      'reservation.manageBookings',
      'reservation.confirmStays',
      'reservation.coordinateEventsAt',
      'reservation.coordinateStaysAt',
      'reservation.checkInGuestsAt',
      'reservation.manageEvents',
      'reservation.manageStaySetup',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('reservation')
    }
    // A member's perk: held without two-step verification, and not the
    // module's staff to deny-by-default access.
    expect(capabilities.get('reservation.stayWithoutCharge')?.module).toBe(
      'reservation-perks',
    )
    expect(roles.get('reservation:free-stay')?.requires).toEqual({
      twoFactor: false,
    })
    expect(
      hasCapabilityInModule(
        getAccessRegistry(payload),
        { grants: [{ role: 'reservation:free-stay' }] },
        'reservation',
      ),
    ).toBe(false)
    // The desk is a site page: its role opens no panel.
    expect(roles.get('reservation:check-in')?.grants).toEqual([
      'reservation.checkInGuestsAt',
    ])
    expect(roles.get('reservation:bookings')?.grants).toEqual(
      [
        'core.panel',
        'profile.find',
        'reservation.manageBookings',
        'reservation.checkInGuestsAt',
      ].sort(),
    )
    // The two coordinators, one pattern: a panel, finding people and their
    // own capability, granted per location; the event
    // coordinator works its locations' desks too.
    expect(roles.get('reservation:event-coordinator')?.grants).toEqual(
      [
        'core.panel',
        'profile.find',
        'reservation.coordinateEventsAt',
        'reservation.checkInGuestsAt',
      ].sort(),
    )
    expect(roles.get('reservation:stay-coordinator')?.grants).toEqual(
      ['core.panel', 'profile.find', 'reservation.coordinateStaysAt'].sort(),
    )
    for (const role of ['check-in', 'event-coordinator', 'stay-coordinator']) {
      expect(roles.get(`reservation:${role}`)?.scope, role).toBe('location')
    }
    for (const role of ['administrator', 'bookings', 'free-stay']) {
      expect(roles.get(`reservation:${role}`)?.scope, role).toBe('site')
    }
    for (const key of [
      'reservation.coordinateEventsAt',
      'reservation.coordinateStaysAt',
      'reservation.checkInGuestsAt',
    ]) {
      expect(capabilities.get(key)?.scope, key).toBe('location')
    }
    expect(roles.get('reservation:coordinator')).toBeUndefined()
  })

  it('takes a per-location grant only with its locations, and a site-wide one without', async () => {
    const stamp = Date.now().toString(36)
    const place = await payload.create({
      collection: 'locations',
      data: { name: `Grant ${stamp}`, slug: `grant-${stamp}` } as never,
      overrideAccess: true,
    })
    type Granted = { grants: { locations?: unknown[] }[] }
    const account = async (role: string, locations?: unknown[]) =>
      (await payload.create({
        collection: 'users',
        data: {
          email: `grant-${stamp}-${crypto.randomUUID()}@example.test`,
          familyName: 'Grant',
          givenName: 'Int',
          grants: [{ locations, role }],
          password: 'int-test-password-1',
        } as never,
        overrideAccess: true,
      })) as unknown as Granted

    await expect(account('reservation:stay-coordinator')).rejects.toThrow(
      /granted per location/,
    )
    const placed = await account('reservation:stay-coordinator', [place.id])
    expect(
      (placed.grants[0]!.locations ?? []).map((value) =>
        String((value as { id?: unknown }).id ?? value),
      ),
    ).toEqual([String(place.id)])
    const everywhere = await account('reservation:bookings', [place.id])
    expect(everywhere.grants[0]!.locations ?? []).toEqual([])
  })

  it('keeps an account saveable when a location under its grant is deleted, the grant then holding nowhere', async () => {
    const stamp = Date.now().toString(36)
    const place = await payload.create({
      collection: 'locations',
      data: { name: `Gone ${stamp}`, slug: `gone-${stamp}` } as never,
      overrideAccess: true,
    })
    const user = await payload.create({
      collection: 'users',
      data: {
        email: `gone-${stamp}@example.test`,
        familyName: 'Gone',
        givenName: 'Int',
        grants: [
          { locations: [place.id], role: 'reservation:stay-coordinator' },
        ],
        password: 'int-test-password-1',
      } as never,
      overrideAccess: true,
    })
    await payload.delete({
      collection: 'locations',
      id: place.id,
      overrideAccess: true,
    })
    const saved = (await payload.update({
      collection: 'users',
      data: { givenName: 'Still' } as never,
      depth: 0,
      id: user.id,
      overrideAccess: true,
    })) as unknown as { grants: { locations?: unknown[] }[] }
    expect(saved.grants[0]!.locations ?? []).toEqual([])
    expect(
      getCapabilityScope(
        getAccessRegistry(payload),
        saved,
        'reservation.coordinateStaysAt',
      ),
    ).toEqual([])
  })

  it('grants, widens and narrows a per-location role from a shell, and journals where', async () => {
    const stamp = Date.now().toString(36)
    const [here, there] = await Promise.all(
      ['here', 'there'].map((name) =>
        payload.create({
          collection: 'locations',
          data: { name: `${name} ${stamp}`, slug: `${name}-${stamp}` } as never,
          overrideAccess: true,
        }),
      ),
    )
    const email = `shell-${stamp}@example.test`
    const user = await payload.create({
      collection: 'users',
      data: {
        email,
        familyName: 'Shell',
        givenName: 'Int',
        password: 'int-test-password-1',
      } as never,
      overrideAccess: true,
    })
    const run = (
      command: typeof grantRole,
      args: Record<string, unknown>,
    ): Promise<unknown> =>
      (command.handler as (context: unknown) => Promise<unknown>)({
        args: { email, ...args },
        getPayload: async () => payload,
        isJSON: true,
      })
    const where = async () =>
      (
        (await payload.findByID({
          collection: 'users',
          depth: 0,
          id: user.id,
          overrideAccess: true,
        })) as unknown as { grants: { locations?: unknown[]; role: string }[] }
      ).grants.map(({ locations, role }) => ({
        locations: (locations ?? []).map(String).sort(),
        role,
      }))

    expect(await run(grantRole, { roles: ['reservation:check-in'] })).toBe(1)
    expect(
      await run(grantRole, { at: here!.slug, roles: ['reservation:bookings'] }),
    ).toBe(1)
    await run(grantRole, { at: here!.slug, roles: ['reservation:check-in'] })
    await run(grantRole, { at: there!.slug, roles: ['reservation:check-in'] })
    // One row, widened, not a second.
    expect(await where()).toEqual([
      {
        locations: [String(here!.id), String(there!.id)].sort(),
        role: 'reservation:check-in',
      },
    ])
    await run(revokeRole, { at: here!.slug, roles: ['reservation:check-in'] })
    expect(await where()).toEqual([
      { locations: [String(there!.id)], role: 'reservation:check-in' },
    ])
    await run(revokeRole, { at: there!.slug, roles: ['reservation:check-in'] })
    expect(await where()).toEqual([])

    const { docs } = await payload.find({
      collection: 'user-journal' as never,
      depth: 0,
      overrideAccess: true,
      pagination: false,
      sort: 'createdAt',
      where: { user: { equals: user.id } },
    })
    const said = (docs as { detail?: string }[]).map((entry) => entry.detail)
    expect(said).toContain(`Granted reservation:check-in at here ${stamp}.`)
    expect(said).toContain(
      `reservation:check-in now holds at here ${stamp}, there ${stamp} (was at here ${stamp}).`,
    )
  })

  it('reserves its paths and registers its account entries', () => {
    for (const path of RESERVATION_PATHS) {
      expect(getReservedPaths(payload.config)).toContainEqual([
        path,
        'reservation',
      ])
    }
    expect(
      getAccountNav(payload.config, 'account').map((entry) => entry.href),
    ).toEqual(
      expect.arrayContaining([
        '/account/reservations',
        '/account/registrations',
      ]),
    )
    expect(
      getAccountNav(payload.config, 'avatar').map((entry) => entry.href),
    ).toEqual(expect.arrayContaining(['/events/check-in', '/stays/check-in']))
  })

  it('declares each collection to the access audit for what it is', () => {
    const { own } = requirePravahaRegistry(payload.config).defaultAccess
    const getKind = (key: string) => getAccessDeclaration(own.get(key))?.kind
    expect(getKind('collections.events.read')).toBe('published')
    expect(getKind('collections.registrations.read')).toBe('owner')
    expect(getKind('collections.registrations.create')).toBe('capability')
    expect(getKind('collections.reservations.read')).toBe('owner')
    expect(getKind('collections.reservations.create')).toBe('capability')
    expect(getKind('collections.stay-rooms.read')).toBe('capability')
    expect(getKind('collections.waiver-snapshots.create')).toBe('nobody')
  })

  it('lists its events in the site’s search and listings, and the posts that name one', async () => {
    const events = getSearchableRegistrations(payload.config).find(
      (entry) => entry.collection === 'events',
    )
    expect(events?.href(['en', 'es'], 'open-day', 'es')).toBe(
      '/es/events/open-day',
    )
    const listed = getListableEntry(payload.config, 'events')
    expect(listed?.fields.schedule).toEqual({
      allDay: 'allDay',
      end: 'endTime',
      start: 'startTime',
    })
    expect(listed?.filters?.map(({ name }) => name)).toEqual(['location'])
    // One location's calendar where a listing is narrowed to that one, read to
    // the page's depth; none for two, or for one read no further than its id.
    const subscribe = (filters?: Record<string, unknown>) =>
      listed!.calendarHref!(['en', 'es'], 'en', filters)
    const site = '/api/events/calendar.ics?locale=en'
    expect(subscribe()).toBe(site)
    expect(subscribe({ location: [{ id: 4, slug: 'main-hall' }] })).toBe(
      `${site}&location=main-hall`,
    )
    expect(subscribe({ location: { id: 4, slug: 'home-of-harmony' } })).toBe(
      `${site}&location=home-of-harmony`,
    )
    expect(subscribe({ location: [] })).toBe(site)
    expect(
      subscribe({ location: [{ slug: 'a' }, { slug: 'b' }] }),
    ).toBeUndefined()
    expect(subscribe({ location: [4] })).toBeUndefined()

    const stamp = Date.now().toString(36)
    const start = Date.now() + 400 * 60 * 60 * 1000
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        sessions: [
          {
            capacity: 5,
            endTime: new Date(start + 2 * 60 * 60 * 1000).toISOString(),
            label: 'Day 1',
            startTime: new Date(start).toISOString(),
          },
        ],
        slug: `named-${stamp}`,
        title: `Named ${stamp}`,
        venue: 'The hall',
      } as never,
      overrideAccess: true,
    })
    const post = (title: string, data: Record<string, unknown>) =>
      payload.create({
        collection: 'posts',
        data: {
          content: {
            root: {
              children: [
                {
                  children: [{ text: title, type: 'text', version: 1 }],
                  type: 'paragraph',
                  version: 1,
                },
              ],
              type: 'root',
              version: 1,
            },
          },
          event: event.id,
          slug: `${title}-${stamp}`.toLowerCase(),
          title,
          ...data,
        } as never,
        overrideAccess: true,
      })
    await post('Report', {
      _status: 'published',
      kind: 'report',
      publishedAt: '2026-02-01T00:00:00.000Z',
    })
    await post('Ahead', {
      _status: 'published',
      publishedAt: '2026-01-01T00:00:00.000Z',
    })
    await post('Draft', { _status: 'draft', kind: 'report' })
    // As the event's page reads them: newest first, published only.
    const posts = getListableEntry(payload.config, 'posts')!
    expect(posts.filters?.map(({ name }) => name)).toContain('event')
    const named = await getCollectionListingItems(payload, posts, {
      limit: 50,
      locale: 'en',
      sort: 'newest',
      where: { event: { equals: event.id } },
    })
    expect(named.map(({ href, title }) => [title, href])).toEqual([
      ['Report', `/en/reports/report-${stamp}`],
      ['Ahead', `/en/articles/ahead-${stamp}`],
    ])
  })

  it('reports its hours and wallets, and offers no wallet it was not given', async () => {
    const domains = requirePravahaRegistry(payload.config).describers.map(
      (describer) => describer({}).domain,
    )
    expect(domains).toEqual(
      expect.arrayContaining(['reservation', 'apple wallet', 'google wallet']),
    )
    const features = await getLivePolicyFeatures(payload)
    expect(features).not.toContain('appleWallet')
    expect(features).not.toContain('googleWallet')
  })
})
