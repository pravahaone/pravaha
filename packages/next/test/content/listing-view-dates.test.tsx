import type { ReactElement, ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { ListingDate } from '../../src/content/listing/listing-date'
import { CardsView } from '../../src/content/listing/views/cards'
import { ListView } from '../../src/content/listing/views/list'
import { TimelineView } from '../../src/content/listing/views/timeline'

/** Returns every element of a type in a tree of unrendered elements. */
const findAll = (node: ReactNode, type: unknown): ReactElement[] => {
  if (!node || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, type))
  const element = node as ReactElement<{ children?: ReactNode }>
  return [
    ...(element.type === type ? [element] : []),
    ...findAll(element.props?.children, type),
  ]
}

// 8 PM on 12 December in Chicago is 02:00 UTC on 13 December.
const post = {
  collection: 'posts',
  date: '2026-12-13T02:00:00.000Z',
  id: 1,
  timezone: 'America/Chicago',
  title: 'News',
} as never

describe('a post’s date in a listing', () => {
  it('is given the zone of its place by the list view', () => {
    const tree = ListView({ items: [post], locale: 'en' } as never)
    const [date] = findAll(tree, ListingDate)
    expect(date?.props).toMatchObject({ timezone: 'America/Chicago' })
  })

  it('is given the zone of its place by the timeline view', () => {
    const tree = TimelineView({ items: [post], locale: 'en' } as never)
    const [date] = findAll(tree, ListingDate)
    expect(date?.props).toMatchObject({ timezone: 'America/Chicago' })
  })

  it('is given no zone for a day, which names the same day everywhere', () => {
    const day = { ...(post as object), date: '2026-12-13', timezone: undefined }
    const tree = ListView({ items: [day], locale: 'en' } as never)
    const [date] = findAll(tree, ListingDate)
    expect(date?.props).toMatchObject({ timezone: undefined })
  })

  it('is given the zone of its place by the cards view', () => {
    const tree = CardsView({ items: [post], locale: 'en' } as never)
    const [date] = findAll(tree, ListingDate)
    expect(date?.props).toMatchObject({ timezone: 'America/Chicago' })
  })
})
