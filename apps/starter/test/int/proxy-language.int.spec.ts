import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { proxy } from '@/proxy'

/** Where the proxy sends an unprefixed path, given `Accept-Language`. */
const sentTo = async (path: string, acceptLanguage?: string) => {
  const response = await proxy(
    new NextRequest(`http://localhost:3000${path}`, {
      headers: acceptLanguage ? { 'accept-language': acceptLanguage } : {},
    }),
  )
  return response.headers.get('location')
}

describe("an unprefixed path's language", () => {
  it('follows the weights in Accept-Language, not their order', async () => {
    expect(await sentTo('/about', 'fr;q=0.1, es;q=0.9')).toBe(
      'http://localhost:3000/es/about',
    )
    expect(await sentTo('/about', 'es;q=0.2, en;q=0.8')).toBe(
      'http://localhost:3000/en/about',
    )
  })

  it('takes a regional tag by its language, and the default otherwise', async () => {
    expect(await sentTo('/', 'es-MX')).toBe('http://localhost:3000/es')
    expect(await sentTo('/about?x=1', 'de')).toBe(
      'http://localhost:3000/en/about?x=1',
    )
    expect(await sentTo('/about')).toBe('http://localhost:3000/en/about')
  })

  it('sets no cookie and no Link header', async () => {
    const response = await proxy(
      new NextRequest('http://localhost:3000/about', {
        headers: { 'accept-language': 'es' },
      }),
    )
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(response.headers.get('link')).toBeNull()
  })
})
