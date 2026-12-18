import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { buildAlbumPath } from '@pravahaone/payload-content/lib'

import { CMSLink } from '../../src/content/link'

vi.mock('next/navigation', () => ({ useParams: () => ({ locale: 'en' }) }))

// A site that renamed the albums collection through `slugMap`.
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({
    defaultLocale: 'en',
    isLocale: (value: unknown) => value === 'en',
    localeCodes: ['en'],
    slugMap: { albums: 'galleries', pages: 'pages', posts: 'posts' },
  }),
}))

describe('a menu or footer link to an album, on a site that renamed the albums collection', () => {
  it('goes to the album’s page, where albums answer', () => {
    const html = renderToStaticMarkup(
      <CMSLink
        label="Summer camp"
        reference={{ relationTo: 'galleries', value: { slug: 'summer-camp' } }}
        type="reference"
      />,
    )
    const href = /<a[^>]*href="([^"]*)"/.exec(html)?.[1]
    expect(href, 'the link is drawn').toBeDefined()
    expect(href).toBe(`/en${buildAlbumPath('summer-camp')}`)
  })
})
