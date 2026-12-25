import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { MobileNav } from '../../src/content/site/mobile-nav'

const en = await getContentMessages('en')

vi.mock('next/navigation', async (load) => ({
  ...(await load<object>()),
  useParams: () => ({ locale: 'en' }),
  usePathname: () => '/en',
}))

it('the drawer names its row of controls, for a site’s CSS', () => {
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en as never} timeZone="UTC">
      <MobileNav
        ctas={[]}
        items={[]}
        locale="en"
        onSearchClick={() => {}}
        utilities={<i>Language</i>}
      />
    </NextIntlClientProvider>,
  )
  const row = /<div [^>]*data-nav-utilities[^>]*>(.*?)<\/div>/.exec(html)?.[1]
  expect(row).toContain('<i>Language</i>')
})
