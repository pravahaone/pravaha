import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { NavListingCard } from '../../src/content/site/nav-listing-card'

describe('a listing in the header', () => {
  it('dates a post by the day it was published on the site’s clock', () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={{}} timeZone="UTC">
        <NavListingCard
          items={[
            {
              collection: 'posts',
              // 8 PM on 12 December in Chicago.
              date: '2026-12-13T02:00:00.000Z',
              id: 1,
              timeZone: 'America/Chicago',
              title: 'News',
            } as never,
          ]}
          locale="en"
        />
      </NextIntlClientProvider>,
    )
    expect(html).toContain('Dec 12, 2026')
  })
})
