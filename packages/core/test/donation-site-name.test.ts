import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchSiteName } from '@pravahaone/payload-donation/api'

import { SITE_IDENTITY_SLUG } from '../src/slugs'

/**
 * The donation plugin reads the site's name over REST, at the global's
 * address. It cannot import the slug, so the two are held together here.
 */
describe('the donation plugin’s read of the site’s name', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks for the site-identity global by its slug', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ siteName: 'Example Organization' })),
      )
    vi.stubGlobal('fetch', fetchMock)

    expect(await fetchSiteName()).toBe('Example Organization')
    expect(String(fetchMock.mock.calls[0]![0])).toContain(
      `/globals/${SITE_IDENTITY_SLUG}?`,
    )
  })
})
