import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Every route lives under the locale segment, so every internal link must
 * carry it. A bare `/contact` still works, the proxy redirects, but at
 * the cost of a round trip per click, a prefetch that fetches the redirect
 * rather than the page, and an `hreflang` story that lies. The check reads
 * every `href` on the page rather than trusting the component that built
 * it, because links come from four places (the header and footer globals,
 * `CMSLink`, rich text) and only the rendered page shows them all.
 */

const LOCALES = ['en', 'es', 'fr', 'hi', 'bn', 'ta', 'te'] as const

/** Paths that are not localized content: the admin panel, APIs, assets. */
const OUTSIDE_LOCALE = /^\/(?:admin|api|_next|media|og)(?:\/|$)/

const internalHrefs = async (page: import('@playwright/test').Page) =>
  (
    await page
      .locator('a[href^="/"]')
      .evaluateAll((anchors) =>
        anchors.map((a) => a.getAttribute('href') ?? ''),
      )
  ).filter((href) => !OUTSIDE_LOCALE.test(href))

const unlocalized = (hrefs: string[]) =>
  hrefs.filter(
    (href) => !new RegExp(`^/(?:${LOCALES.join('|')})(?:/|$|[?#])`).test(href),
  )

test.describe('internal links carry the locale', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  for (const path of ['/en', '/en/posts', '/en/legal/terms', '/en/locations']) {
    test(`every internal link on ${path}`, async ({ page }) => {
      await page.goto(path)
      const hrefs = await internalHrefs(page)
      expect(hrefs.length, 'the page must have internal links').toBeGreaterThan(
        0,
      )
      expect(unlocalized(hrefs), `unlocalized links on ${path}`).toEqual([])
    })
  }

  test('a rich-text link, internal or typed, lands on the locale', async ({
    page,
  }) => {
    const target = await fixtures.page({ bodyText: 'Link target' })
    const post = await fixtures.post({
      bodyText: 'placeholder',
      title: 'A post with links',
    })
    const link = (
      fields: Record<string, unknown>,
      text: string,
    ): Record<string, unknown> => ({
      type: 'link',
      children: [
        {
          type: 'text',
          detail: 0,
          format: 0,
          mode: 'normal',
          style: '',
          text,
          version: 1,
        },
      ],
      direction: 'ltr',
      fields,
      format: '',
      indent: 0,
      version: 3,
    })
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'posts',
      id: post.id,
      overrideAccess: true,
      data: {
        content: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                children: [
                  link(
                    { linkType: 'custom', newTab: false, url: '/contact' },
                    'typed',
                  ),
                  {
                    type: 'text',
                    detail: 0,
                    format: 0,
                    mode: 'normal',
                    style: '',
                    text: ' and ',
                    version: 1,
                  },
                  link(
                    {
                      doc: { relationTo: 'pages', value: target.id },
                      linkType: 'internal',
                      newTab: false,
                    },
                    'internal',
                  ),
                ],
                direction: 'ltr',
                format: '',
                indent: 0,
                textFormat: 0,
                version: 1,
              },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
          },
        },
      },
    })

    await page.goto(`/en/posts/${post.slug}`)
    const article = page.locator('article')
    await expect(article.getByRole('link', { name: 'typed' })).toHaveAttribute(
      'href',
      '/en/contact',
    )
    await expect(
      article.getByRole('link', { name: 'internal' }),
    ).toHaveAttribute('href', `/en/${target.slug}`)
  })
})
