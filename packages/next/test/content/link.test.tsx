import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SiteProvider } from '@pravahaone/payload-content/client/react'

import { CMSLink } from '../../src/content/link'

type Site = Parameters<typeof SiteProvider>[0]['site']

const hrefOf = (url: string, site: Partial<Site> = {}) =>
  /href="([^"]*)"/.exec(
    renderToStaticMarkup(
      <SiteProvider
        site={{
          defaultLocale: 'en',
          locales: [
            { code: 'en', label: 'English' },
            { code: 'es', label: 'Español' },
          ],
          ...site,
        }}
      >
        <CMSLink label="Go" type="custom" url={url} />
      </SiteProvider>,
    ),
  )?.[1]

describe('a link written in the content', () => {
  it("is drawn in the page's language where it names a page", () => {
    expect(hrefOf('/contact')).toBe('/en/contact')
  })

  it('keeps a path into the admin panel as it is, which has no language', () => {
    for (const url of ['/admin', '/admin/collections/pages']) {
      expect(hrefOf(url), url).toBe(url)
    }
  })

  it('follows the panel where the site moved it', () => {
    expect(hrefOf('/staff', { adminRoute: '/staff' })).toBe('/staff')
    expect(hrefOf('/admin', { adminRoute: '/staff' })).toBe('/en/admin')
    expect(hrefOf('/administration', { adminRoute: '/admin' })).toBe(
      '/en/administration',
    )
  })
})
