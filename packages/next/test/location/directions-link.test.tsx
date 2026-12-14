import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  appleMapsUrl,
  googleMapsUrl,
  openStreetMapUrl,
} from '@pravahaone/core/lib'
import { DirectionsLink } from '@pravahaone/core/react'

const address = {
  city: 'Springfield',
  country: 'US',
  latitude: 39.78,
  longitude: -89.65,
  postalCode: '62701',
  state: 'IL',
  streetAddress: '1 Main St',
}

const hrefsOf = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) =>
    href!.replaceAll('&amp;', '&'),
  )

describe('the directions for an address', () => {
  it('link to OpenStreetMap beside Google and Apple', () => {
    const html = renderToStaticMarkup(
      <DirectionsLink
        appleUrl={appleMapsUrl(address)}
        googleUrl={googleMapsUrl(address)}
        label="Get Directions"
        openStreetMapUrl={openStreetMapUrl(address)}
      />,
    )
    expect(hrefsOf(html)).toEqual([
      googleMapsUrl(address),
      'https://www.openstreetmap.org/?mlat=39.78&mlon=-89.65#map=17/39.78/-89.65',
    ])
    expect(html).toContain('>OpenStreetMap</a>')
  })

  it('are the OpenStreetMap link alone when it is the only one', () => {
    const html = renderToStaticMarkup(
      <DirectionsLink
        label="Get Directions"
        openStreetMapUrl="https://www.openstreetmap.org/way/123"
      />,
    )
    expect(hrefsOf(html)).toEqual(['https://www.openstreetmap.org/way/123'])
  })
})
