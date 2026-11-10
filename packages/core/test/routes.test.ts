import { describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import { createRegistry } from '../src/plugin/registry'
import {
  accountNavOf,
  normalizePath,
  notReservedPath,
  registerAccountNav,
  reservedPathOwner,
  reservedPathsOf,
  reservePaths,
} from '../src/plugin/routes'

const pravahaConfig = {
  site: {
    locales: [{ code: 'en', label: 'English' }],
    defaultLocale: 'en',
    timeZone: 'UTC',
    reservedPaths: [],
  },
} as never

const config = (): Config => {
  const payloadConfig = {} as Config
  createRegistry(payloadConfig, pravahaConfig)
  return payloadConfig
}

describe('normalizePath', () => {
  it('lower-cases and trims slashes', () => {
    expect(normalizePath(' /Store/ ')).toBe('/store')
    expect(normalizePath('account/donations')).toBe('/account/donations')
  })

  it('accepts * as any segment but the first', () => {
    expect(normalizePath('/locations/*')).toBe('/locations/*')
    expect(normalizePath('/a/*/b')).toBe('/a/*/b')
    expect(() => normalizePath('/*')).toThrow(/not a reservable path/)
  })

  it('refuses dynamic and malformed paths', () => {
    expect(() => normalizePath('/posts/[slug]')).toThrow(
      /not a reservable path/,
    )
    expect(() => normalizePath('/')).toThrow(/not a reservable path/)
    expect(() => normalizePath('/a b')).toThrow(/not a reservable path/)
  })
})

describe('reservePaths', () => {
  it('records the owner of each path', () => {
    const c = reservePaths(config(), 'store', ['/store', '/store/checkout'])
    expect(reservedPathsOf(c)).toEqual([
      ['/store', 'store'],
      ['/store/checkout', 'store'],
    ])
  })

  it('lets an owner repeat its own reservation and refuses another owner', () => {
    const c = reservePaths(config(), 'store', ['/store'])
    expect(() => reservePaths(c, 'store', ['/store'])).not.toThrow()
    expect(() => reservePaths(c, 'donation', ['/store'])).toThrow(
      'donation cannot reserve /store: store already holds it.',
    )
  })

  it('allows a module to mount under another module’s path', () => {
    const c = reservePaths(config(), 'profile', ['/account'])
    expect(() =>
      reservePaths(c, 'donation', ['/account/donations']),
    ).not.toThrow()
  })
})

describe('reservedPathOwner', () => {
  const c = reservePaths(config(), 'store', ['/store'])
  reservePaths(c, 'web', ['/donation/donate', '/locations/*'])

  it('matches the reserved path and everything beneath it', () => {
    expect(reservedPathOwner(c, 'store')).toBe('store')
    expect(reservedPathOwner(c, '/store/about')).toBe('store')
    expect(reservedPathOwner(c, 'STORE')).toBe('store')
    expect(reservedPathOwner(c, '/en/store')).toBe('store')
    expect(reservedPathOwner(c, '/en')).toBeUndefined()
    expect(reservedPathOwner(c, 'storefront')).toBeUndefined()
    expect(reservedPathOwner(c, '')).toBeUndefined()
  })

  it('leaves the landing page above a module’s routes to editors', () => {
    expect(reservedPathOwner(c, 'donation')).toBeUndefined()
    expect(reservedPathOwner(c, '/donation/donate')).toBe('web')
    expect(reservedPathOwner(c, '/en/donation/donate/thanks')).toBe('web')
    expect(reservedPathOwner(c, 'locations')).toBeUndefined()
    expect(reservedPathOwner(c, '/locations/springfield')).toBe('web')
    expect(reservedPathOwner(c, 'locations-map')).toBeUndefined()
  })

  it('takes a wildcard in the middle: one route beneath every document', () => {
    const tree = reservePaths(config(), 'location', ['/locations/*/vcard'])
    expect(reservedPathOwner(tree, '/locations')).toBeUndefined()
    expect(reservedPathOwner(tree, '/locations/springfield')).toBeUndefined()
    expect(
      reservedPathOwner(tree, '/locations/springfield/history'),
    ).toBeUndefined()
    expect(reservedPathOwner(tree, '/locations/springfield/vcard')).toBe(
      'location',
    )
    expect(reservedPathOwner(tree, '/en/locations/springfield/vcard/x')).toBe(
      'location',
    )
    expect(normalizePath('/locations/*/vcard')).toBe('/locations/*/vcard')
    expect(() => normalizePath('/*/vcard')).toThrow(/not a reservable path/)
  })

  it('backs the field validator', () => {
    const req = { payload: { config: c } } as never
    expect(notReservedPath('about', { req } as never)).toBe(true)
    expect(notReservedPath(null, { req } as never)).toBe(true)
    expect(notReservedPath('store', { req } as never)).toMatch(
      /reserved by the store module/,
    )
  })
})

describe('registerAccountNav', () => {
  it('filters by placement and sorts by order, stable within an order', () => {
    const c = config()
    registerAccountNav(c, 'reservation', [
      {
        href: '/account/registrations',
        label: 'reservation.nav.events',
        placement: ['account'],
        order: 60,
      },
      {
        href: '/account/reservations',
        label: 'reservation.nav.reservations',
        placement: ['account'],
        order: 60,
      },
    ])
    registerAccountNav(c, 'store', [
      {
        href: '/Store',
        label: 'store.nav.store',
        placement: ['avatar'],
        order: 10,
      },
      {
        href: '/account/notifications#newsletter',
        label: 'newsletter.nav.preferences',
        placement: ['avatar'],
        order: 20,
      },
    ])
    registerAccountNav(c, 'profile', [
      {
        href: '/account',
        label: 'profile.nav.profile',
        placement: ['account', 'avatar'],
      },
    ])

    expect(accountNavOf(c, 'account').map((entry) => entry.href)).toEqual([
      '/account',
      '/account/registrations',
      '/account/reservations',
    ])
    expect(
      accountNavOf(c, 'avatar').map((entry) => `${entry.owner}:${entry.href}`),
    ).toEqual([
      'profile:/account',
      'store:/store',
      'store:/account/notifications#newsletter',
    ])
  })
})
