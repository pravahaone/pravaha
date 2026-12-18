import { Children, isValidElement, type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { Location } from '@pravahaone/payload-location/types'

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))

const { LocationDetail } = await import('../../src/location/location-detail')

/** Returns the lede the location's page hands its header. */
const ledeOf = async (address: Location['address']) => {
  const page = (await LocationDetail({
    locale: 'en',
    location: { address, id: 1, name: 'Head office' } as Location,
    pageUrl: 'https://example.com/en/locations/head-office',
    related: [],
  })) as ReactElement<{ children: unknown }>
  const header = Children.toArray(page.props.children as never).find(
    (child): child is ReactElement<{ lede?: string }> =>
      isValidElement(child) && 'lede' in (child.props as object),
  )
  return header?.props.lede
}

describe("the town line under a location's name", () => {
  it('writes the name of a state that is stored as a code', async () => {
    expect(
      await ledeOf({
        country: 'JP',
        locality: 'Chiyoda',
        postalCode: '100-0001',
        region: '13',
        streetAddress: '1-1 Chiyoda',
      }),
    ).toBe('Chiyoda, 東京都')
  })

  it('writes a state as stored where the post does', async () => {
    expect(
      await ledeOf({
        country: 'US',
        locality: 'Springfield',
        postalCode: '62701',
        region: 'IL',
        streetAddress: '1 Main St',
      }),
    ).toBe('Springfield, IL')
  })
})
