import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/** The newsletter's signup form where an editor placed it on a page. */
test.describe('a page with the newsletter’s signup form', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('offers a visitor the tags they can subscribe to, and takes the address', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const name = uniqueSlug('letters')
    const tag = await payload.create({
      collection: 'tags',
      data: { newsletter: { subscribable: true }, slug: name, title: name },
      overrideAccess: true,
    })
    fixtures.track('tags', tag.id)
    const slug = uniqueSlug('newsletter')
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'content',
            columns: [
              { richText: richText('One letter a month.'), size: 'full' },
            ],
          },
          { blockType: 'newsletterSignup' },
        ],
        slug,
        title: `Newsletter ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    await page.goto(`/en/${slug}`)
    const form = page.locator('main form')
    await form.getByLabel('Email').fill(`${name}@e2e.invalid`)
    // A site with one tag starts with it ticked, and shows no box.
    const box = form.getByRole('checkbox', { name })
    if (await box.count()) await box.check()
    const answered = page.waitForResponse(/\/api\/subscribers\/subscribe/)
    await form.getByRole('button').click()
    expect((await answered).status()).toBe(200)
    await expect(form).toHaveCount(0)

    // The row is written after the answer is sent.
    await expect
      .poll(async () => {
        const { docs } = await payload.find({
          collection: 'subscribers',
          overrideAccess: true,
          where: { email: { equals: `${name}@e2e.invalid` } },
        })
        for (const { id } of docs) fixtures.track('subscribers', id)
        return docs.length
      })
      .toBe(1)
  })
})
