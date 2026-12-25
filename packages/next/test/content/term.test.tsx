import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { InlineRichText } from '../../src/content/inline-rich-text'

vi.mock('next/navigation', () => ({ useParams: () => ({ locale: 'es' }) }))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({
    defaultLocale: 'en',
    isLocale: (value: unknown) => value === 'en' || value === 'es',
    localeCodes: ['en', 'es'],
    slugMap: { albums: 'albums', glossary: 'glossary', pages: 'pages' },
  }),
}))

// The popover's trigger is what a page is sent; its box opens in a browser.
vi.mock('next/dynamic', async () => {
  const { Term } = await import('../../src/content/term')
  return { default: () => Term }
})

const draw = (relationTo: string, value: unknown) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="es" messages={{}} onError={() => {}}>
      <InlineRichText
        data={
          {
            root: {
              children: [
                {
                  children: [
                    {
                      children: [
                        { format: 0, text: 'ICMP', type: 'text', version: 1 },
                      ],
                      fields: {
                        doc: { relationTo, value },
                        linkType: 'internal',
                        newTab: false,
                      },
                      type: 'link',
                      version: 3,
                    },
                  ],
                  type: 'paragraph',
                  version: 1,
                },
              ],
              type: 'root',
              version: 1,
            },
          } as never
        }
      />
    </NextIntlClientProvider>,
  )

const entry = {
  language: 'en',
  meaning: 'The messages a network sends about itself.',
  path: 'glossary#icmp',
  term: 'ICMP',
}

describe('a link to a glossary entry', () => {
  it('is a link to its place on the glossary page, which works without JavaScript', () => {
    const html = draw('glossary', entry)
    expect(html).toMatch(/<a[^>]*href="\/es\/glossary#icmp"[^>]*>ICMP<\/a>/)
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).not.toContain('<abbr')
  })

  it('is marked as an abbreviation where the entry has a full form', () => {
    const html = draw('glossary', {
      ...entry,
      expansion: 'Internet Control Message Protocol',
    })
    expect(html).toMatch(/<abbr[^>]*>ICMP<\/abbr>/)
    expect(html).not.toContain('title=')
  })

  it.each([
    ['is not published', { ...entry, path: null }],
    ['may not be read', 'an-id'],
    ['is gone', null],
  ])('is the plain word where the entry %s', (_, value) => {
    const html = draw('glossary', value)
    expect(html).toContain('ICMP')
    expect(html).not.toContain('<a')
  })

  it('leaves a link to another document as it was', () => {
    const html = draw('pages', { path: 'about', slug: 'about' })
    expect(html).toMatch(/<a[^>]*href="\/es\/about"/)
    expect(html).not.toContain('aria-haspopup')
  })
})
