import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { LISTING_TAG } from '@pravahaone/payload-content/lib'

const cached = vi.hoisted(() => ({ calls: [] as unknown[][] }))
const offered = vi.hoisted(() => ({
  subscribe: undefined as string | undefined,
}))

vi.mock('next/cache', () => ({
  unstable_cache:
    (...args: unknown[]) =>
    (...callArgs: unknown[]) => {
      cached.calls.push(args)
      return (args[0] as (...a: unknown[]) => unknown)(...callArgs)
    },
}))

vi.mock('@pravahaone/payload-content/server/listing', () => ({
  getListingContext: () => offered,
  getListingItems: async () => [],
}))

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string, values: object) =>
    `${key} ${JSON.stringify(values)}`,
}))

const { ListingBlock } = await import('../../src/content/blocks/listing')
const { defineRenderers } = await import('../../src/content/renderers')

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

  it('draws an empty calendar where its feed can be subscribed to, and no other empty view', async () => {
    const draw = async (view: string) => {
      const seen: { calendarLinks?: { outlookWork: string } }[] = []
      const View = (props: (typeof seen)[number]) => {
        seen.push(props)
        return null
      }
      const html = await ListingBlock({
        blockType: 'listing',
        collection: 'events',
        filters: { events: { location: [{ name: 'Hall', slug: 'hall' }] } },
        locale: 'en',
        payload: {
          config: { serverURL: 'https://site.example' },
          findGlobal: async () => ({ siteName: 'Site' }),
        } as never,
        populateBy: 'collection',
        registry: defineRenderers({
          listingViews: { [view]: { default: View } },
        }),
        view,
      } as never)
      renderToStaticMarkup(html)
      return seen
    }
    offered.subscribe = '/api/events/calendar.ics?locale=en&location=hall'
    const [calendar] = await draw('calendar')
    expect(
      new URL(calendar!.calendarLinks!.outlookWork).searchParams.get('name'),
    ).toBe('nameLocation {"location":"Hall","site":"Site"}')
    expect(await draw('cards')).toEqual([])
    offered.subscribe = undefined
    expect(await draw('calendar')).toEqual([])
  })
})
