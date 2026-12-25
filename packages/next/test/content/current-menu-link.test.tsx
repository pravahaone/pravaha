import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SiteProvider } from '@pravahaone/payload-content/client/react'
import { getContentMessages } from '@pravahaone/payload-content/messages'

import { MegaMenu } from '../../src/content/site/mega-menu'
import { MobileNav } from '../../src/content/site/mobile-nav'

const en = await getContentMessages('en')

const route = vi.hoisted(() => ({ pathname: '/en' }))
vi.mock('next/navigation', async (load) => ({
  ...(await load<object>()),
  useParams: () => ({ locale: 'en' }),
  usePathname: () => route.pathname,
}))

const link = (url: string, label = url) => ({ label, type: 'custom', url })
const items = [
  {
    id: 'about',
    label: 'About',
    link: link('/about'),
    panel: {
      groups: [
        {
          items: [
            { id: 'team', link: link('/about/team/') },
            { id: 'part', link: link('/about/team#board') },
          ],
        },
      ],
    },
  },
  {
    id: 'visit',
    label: 'Visit',
    panel: { groups: [{ items: [{ id: 'hours', link: link('/hours') }] }] },
  },
  { id: 'news', label: 'News', link: link('/news') },
  { id: 'history', label: 'ইতিহাস', link: link('/ইতিহাস') },
] as never

const draw = (menu: React.ReactNode) =>
  renderToStaticMarkup(
    <SiteProvider
      site={{
        defaultLocale: 'en',
        locales: [{ code: 'en', label: 'English' }],
      }}
    >
      <NextIntlClientProvider locale="en" messages={en as never} timeZone="UTC">
        {menu}
      </NextIntlClientProvider>
    </SiteProvider>,
  )

/** The addresses of the links marked as the page the menu is on. */
const currentLinks = (html: string) =>
  (html.match(/<a [^>]*>/g) ?? [])
    .filter((tag) => tag.includes('aria-current="page"'))
    .map((tag) => /href="([^"]*)"/.exec(tag)?.[1])

const menus = {
  bar: { menu: <MegaMenu items={items} locale="en" />, trigger: 'button' },
  drawer: {
    menu: (
      <MobileNav ctas={[]} items={items} locale="en" onSearchClick={() => {}} />
    ),
    trigger: 'summary',
  },
}

describe.each(Object.entries(menus))('the %s', (_, { menu, trigger }) => {
  /** Whether each section's trigger is marked, in the order of the menu. */
  const currentSections = (html: string) =>
    (html.match(new RegExp(`<${trigger} [^>]*>`, 'g')) ?? [])
      .filter((tag) => trigger !== 'button' || tag.includes('data-nav-control'))
      .map((tag) => tag.includes('data-current="true"'))

  beforeEach(() => {
    route.pathname = '/en'
  })

  it('marks the link of the page shown, and the section that holds it', () => {
    route.pathname = '/en/about/team'
    const html = draw(menu)
    expect(currentLinks(html)).toEqual(['/en/about/team'])
    expect(currentSections(html)).toEqual([true, false])
  })

  it('marks a section on its own page', () => {
    route.pathname = '/en/about'
    const html = draw(menu)
    expect(currentLinks(html)).toEqual(['/en/about'])
    expect(currentSections(html)).toEqual([true, false])
  })

  it('marks a link with no panel, and no section', () => {
    route.pathname = '/en/news'
    const html = draw(menu)
    expect(currentLinks(html)).toEqual(['/en/news'])
    expect(currentSections(html)).toEqual([false, false])
  })

  it('marks a link whose address has other letters than Latin ones', () => {
    route.pathname = encodeURI('/en/ইতিহাস')
    expect(currentLinks(draw(menu))).toEqual(['/en/ইতিহাস'])
  })

  it('marks nothing on a page the menu does not name', () => {
    route.pathname = '/en/about/history'
    const html = draw(menu)
    expect(currentLinks(html)).toEqual([])
    expect(currentSections(html)).toEqual([false, false])
  })
})
