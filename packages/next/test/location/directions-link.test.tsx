import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  buildAppleMapsUrl,
  buildGoogleMapsUrl,
  buildOpenStreetMapUrl,
} from '@pravahaone/core/lib'
import { DirectionsLink } from '@pravahaone/core/react'

const address = {
  locality: 'Springfield',
  country: 'US',
  latitude: 39.78,
  longitude: -89.65,
  postalCode: '62701',
  region: 'IL',
  streetAddress: '1 Main St',
}

const getHrefs = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) =>
    href!.replaceAll('&amp;', '&'),
  )

describe('the directions for an address', () => {
  it('link to OpenStreetMap beside Google and Apple', () => {
    const html = renderToStaticMarkup(
      <DirectionsLink
        appleUrl={buildAppleMapsUrl(address)}
        googleUrl={buildGoogleMapsUrl(address)}
        label="Get Directions"
        openStreetMapUrl={buildOpenStreetMapUrl(address)}
      />,
    )
    expect(getHrefs(html)).toEqual([
      buildGoogleMapsUrl(address),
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
    expect(getHrefs(html)).toEqual(['https://www.openstreetmap.org/way/123'])
  })
})
