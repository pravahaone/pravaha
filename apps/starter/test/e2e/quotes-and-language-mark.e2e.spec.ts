import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A checked quote with its speaker and translator, and a run of prose
 * marked with its language, which the page sets `lang` on. The starter
 * marks no language on a quote's original, so none is shown. The fixtures
 * are the spec's own.
 */
test.describe('a saying in its original language', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('shows the quote with its speaker and translator, and a marked run with its language', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('saying')
    const speaker = await payload.create({
      collection: 'biographies',
      data: { _status: 'published', name: `Mira Okafor ${slug}`, slug },
      overrideAccess: true,
    })
    fixtures.track('biographies', speaker.id)
    const saying = await payload.create({
      collection: 'quotes',
      data: {
        _status: 'published',
        checked: { against: 'The Allotment Year, second edition' },
        speaker: speaker.id,
        text: `Working together makes the work easier ${slug}`,
        translator: 'Our translation',
      },
      overrideAccess: true,
    })
    fixtures.track('quotes', saying.id)

    const paragraph = (children: Record<string, unknown>[]) => ({
      root: {
        children: [
          {
            children,
            direction: 'ltr',
            format: '',
            indent: 0,
            type: 'paragraph',
            version: 1,
          },
        ],
        direction: 'ltr',
        format: '',
        indent: 0,
        type: 'root',
        version: 1,
      },
    })
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          { blockType: 'quote', quote: saying.id },
          {
            blockType: 'content',
            columns: [
              {
                richText: paragraph([
                  {
                    format: 0,
                    text: 'The motto is ',
                    type: 'text',
                    version: 1,
                  },
                  {
                    $: { lang: 'hi' },
                    format: 0,
                    text: 'मिलकर काम करें',
                    type: 'text',
                    version: 1,
                  },
                ]),
                size: 'full',
              },
            ],
          },
        ],
        slug: `page-${slug}`,
        title: `Saying ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    const response = await page.goto(`/en/page-${slug}`)
    expect(response?.status()).toBe(200)
    const quote = page.locator('figure').filter({ hasText: slug })
    await expect(quote.locator('blockquote p').first()).toHaveText(
      `Working together makes the work easier ${slug}`,
    )
    await expect(quote.getByText(`Mira Okafor ${slug}`)).toBeVisible()
    await expect(quote.getByText('Translation: Our translation')).toBeVisible()
    await expect(
      page.locator('span[lang="hi"]').filter({ hasText: 'मिलकर काम करें' }),
    ).toHaveText('मिलकर काम करें')
  })
})
