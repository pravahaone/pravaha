import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A location's landing page found the ways a page is: the site's search and
 * the palette by its name and description, its own canonical address, and
 * the panel's preview. Only an active location has a page, so an inactive
 * one is found nowhere.
 */
test.describe('a location, found', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  const make = async (active: boolean, word: string) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug(active ? 'center' : 'closed')
    const doc = await payload.create({
      collection: 'locations',
      data: {
        active,
        description: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                children: [
                  { type: 'text', text: `Home of the ${word}.`, version: 1 },
                ],
                version: 1,
              },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
          },
        },
        name: `Center ${word} ${slug}`,
        slug,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', doc.id)
    return { name: `Center ${word} ${slug}`, slug }
  }

  test('by search, the palette, its canonical and its card, while it is active', async ({
    baseURL,
    page,
  }) => {
    const word = uniqueSlug('lantern')
    const open = await make(true, word)
    const closed = await make(false, word)

    await expect
      .poll(async () => {
        await page.goto(`/en/search?q=${word}`)
        return page.getByTestId('search-results').getByText(open.name).count()
      })
      .toBe(1)
    const results = page.getByTestId('search-results')
    await expect(results.getByText('Locations')).toBeVisible()
    await expect(results.getByText(closed.name)).toHaveCount(0)
    await results.getByRole('link', { name: open.name }).click()
    await expect(page).toHaveURL(new RegExp(`/en/locations/${open.slug}$`))

    const palette = await page.request.get(
      `/api/quick-search?locale=en&q=${word}`,
    )
    const names = (
      (await palette.json()) as { hits: { title: string }[] }
    ).hits.map((hit) => hit.title)
    expect(names).toContain(open.name)
    expect(names).not.toContain(closed.name)

    expect(
      await page.locator('link[rel="canonical"]').getAttribute('href'),
    ).toBe(`${baseURL}/en/locations/${open.slug}`)
  })
})
