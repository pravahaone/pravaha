import { describe, expect, it, vi } from 'vitest'

import { LISTING_TAG } from '@pravahaone/payload-content/lib'

const cached = vi.hoisted(() => ({ calls: [] as unknown[][] }))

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

const { ListingBlock } = await import('../../src/content/blocks/listing')

describe('a listing block on a page', () => {
  it('reads its items under the listing tag, so a listed document that changes purges the page', async () => {
    await ListingBlock({
      blockType: 'listing',
      collection: 'posts',
      locale: 'en',
      payload: { config: {} } as never,
      populateBy: 'collection',
      view: 'list',
    } as never)
    expect(cached.calls).toHaveLength(1)
    expect(cached.calls[0]![2]).toMatchObject({ tags: [LISTING_TAG] })
  })
})
