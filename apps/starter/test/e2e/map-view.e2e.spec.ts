import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The listing's map view: nothing of the base map
 * loads until a visitor asks, the page says where it would come from, and
 * the same places are listed as links beneath. The base map itself is a
 * third party's and is not asked for here. The fixtures are the spec's own.
 */
test.describe('a map of places', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('waits to be asked before loading the map, and lists its places', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('springfield')
    const ids: (number | string)[] = []
    for (const [name, latitude, longitude] of [
      [`Art Institute ${slug}`, 41.8796, -87.6237],
      [`Fine Arts Building ${slug}`, 41.8763, -87.6247],
    ] as const) {
      const place = await payload.create({
        collection: 'places',
        data: {
          _status: 'published',
          coordinates: { latitude, longitude },
          kind: 'building',
          name,
          slug: `${slug}-${ids.length}`,
        },
        overrideAccess: true,
      })
      fixtures.track('places', place.id)
      ids.push(place.id)
    }
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'listing',
            selectedDocs: ids.map((value) => ({ relationTo: 'places', value })),
            populateBy: 'selection',
            view: 'map',
          },
        ],
        slug: `map-${slug}`,
        title: `Map ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    const tiles: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('openfreemap')) tiles.push(request.url())
    })
    const response = await page.goto(`/en/map-${slug}`)
    expect(response?.status()).toBe(200)
    await expect(
      page.getByRole('button', { name: 'Show the map' }),
    ).toBeVisible()
    await expect(
      page.getByText(/drawn from tiles\.openfreemap\.org/),
    ).toBeVisible()
    const places = page.getByRole('list', { name: 'The places on the map' })
    await expect(places.getByRole('listitem')).toHaveText([
      `Art Institute ${slug}`,
      `Fine Arts Building ${slug}`,
    ])
    expect(tiles).toEqual([])
  })
})
