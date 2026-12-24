import { beforeEach, describe, expect, it, vi } from 'vitest'

const cached = vi.hoisted(() => ({ calls: [] as unknown[][] }))
const site = vi.hoisted(() => ({ serverURL: 'https://one.example.org' }))

vi.mock('next/cache', () => ({
  unstable_cache:
    (...args: unknown[]) =>
    (...callArgs: unknown[]) => {
      cached.calls.push(args)
      return (args[0] as (...a: unknown[]) => unknown)(...callArgs)
    },
}))

vi.mock('@pravahaone/payload-content/server/listing', () => ({
  getListingContext: () => ({}),
  getListingItems: async () => [],
}))

vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({ sitemap: async () => [] }),
  loadPayload: async () => ({ config: { serverURL: site.serverURL } }),
}))

const { ListingBlock } = await import('../../src/content/blocks/listing')
const { createSitemapRoute } = await import('../../src/views/content/sitemap')

/** Returns the key parts of every cache entry read while `read` ran. */
const keysOf = async (read: () => Promise<unknown>): Promise<string[]> => {
  cached.calls.length = 0
  await read()
  return cached.calls.flatMap((call) => call[1] as string[])
}

const listing = (serverURL: string) => () =>
  ListingBlock({
    blockType: 'listing',
    collection: 'posts',
    locale: 'en',
    payload: { config: { serverURL } } as never,
    populateBy: 'collection',
    view: 'list',
  } as never) as Promise<unknown>

describe('a cache entry that holds the site’s address', () => {
  beforeEach(() => {
    site.serverURL = 'https://one.example.org'
  })

  it('is keyed by that address for a listing', async () => {
    const one = await keysOf(listing('https://one.example.org'))
    const two = await keysOf(listing('https://two.example.org'))
    expect(one).toContain('https://one.example.org')
    expect(two).toContain('https://two.example.org')
    expect(one).not.toEqual(two)
  })

  it('is keyed by that address for the sitemap', async () => {
    const route = createSitemapRoute({} as never)
    const one = await keysOf(route)
    site.serverURL = 'https://two.example.org'
    const two = await keysOf(route)
    expect(one).toContain('https://one.example.org')
    expect(two).toContain('https://two.example.org')
  })
})
