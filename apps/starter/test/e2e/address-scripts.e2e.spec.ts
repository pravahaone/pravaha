import { AuthFixtures } from './fixtures/auth'
import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/** Rich text that begins with headings of the second level. */
const withHeadings = (headings: string[], text: string) => {
  const body = richText<{ root: { children: unknown[] } }>(text)
  body.root.children.unshift(
    ...headings.map((heading) => ({
      children: [{ format: 0, text: heading, type: 'text', version: 1 }],
      direction: null,
      format: '',
      indent: 0,
      tag: 'h2',
      type: 'heading',
      version: 1,
    })),
  )
  return body
}

/**
 * A title with no Latin letter gives an address in its own script. Next
 * hands a page such an address percent-encoded, and the document is stored
 * under the letters themselves.
 */
test.describe('an address in another script', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  const stamp = uniqueSlug('script')
  let pagePath: string
  let publicationSlug: string

  const create = async (collection: string, data: object) => {
    const payload = await getPayloadClient()
    const doc = await payload.create({
      collection: collection as 'posts',
      data: { _status: 'published', ...data } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track(collection, doc.id)
    return doc as unknown as { id: number; path: string; slug: string }
  }

  test.beforeAll(async () => {
    const parent = await create('pages', {
      hero: { type: 'none' },
      layout: [{ blockType: 'content', columns: [] }],
      title: `আমাদের কথা ${stamp}`,
    })
    const child = await create('pages', {
      hero: { type: 'none' },
      layout: [
        {
          blockType: 'content',
          columns: [{ richText: richText('A page beneath it.'), size: 'full' }],
        },
      ],
      parent: parent.id,
      title: 'ইতিহাস',
    })
    pagePath = child.path

    const publication = await create('publications', {
      access: 'public',
      kind: 'periodical',
      title: `পত্রিকা ${stamp}`,
    })
    publicationSlug = publication.slug
    await create('publication-entries', {
      access: 'public',
      body: withHeadings(['প্রথম ভাগ', 'দ্বিতীয় ভাগ'], 'An entry in Bengali.'),
      publication: publication.id,
      title: 'প্রথম অধ্যায়',
    })
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('opens a post, in the sitemap and the feed too, and shows its next change', async ({
    context,
    page,
  }) => {
    // Through the server, so that each save drops what it has cached.
    await auth.signInAs(context, 'content:administrator')
    const created = await context.request.post('/api/posts', {
      data: {
        _status: 'draft',
        content: withHeadings(['الفصل الأول'], 'A post in Arabic.'),
        kind: 'article',
        title: `من نحن ${stamp}`,
      },
    })
    expect(created.status(), 'post created').toBe(201)
    const post = (await created.json()).doc
    fixtures.track('posts', post.id)
    expect(post.slug).toBe(`من-نحن-${stamp}`)
    // As the panel does, whose first save is a draft.
    const published = await context.request.patch(`/api/posts/${post.id}`, {
      data: { _status: 'published' },
    })
    expect(published.status(), 'post published').toBe(200)

    const address = `/en/articles/${encodeURIComponent(post.slug)}`
    const response = await page.goto(`/en/articles/${post.slug}`)
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `من نحن ${stamp}`,
    )
    const canonical = await page
      .locator('link[rel="canonical"]')
      .getAttribute('href')
    expect(new URL(canonical!).pathname).toBe(address)
    await expect(page.locator('[id="الفصل-الأول"]')).toHaveText('الفصل الأول')

    const sitemap = await page.request.get('/sitemap.xml')
    expect(await sitemap.text()).toContain(`${address}<`)
    const feed = await page.request.get('/en/feeds/articles')
    expect(await feed.text()).toContain(address)

    const changed = await context.request.patch(`/api/posts/${post.id}`, {
      data: { title: `عن المركز ${stamp}` },
    })
    expect((await changed.json()).doc.slug).toBe(post.slug)
    await page.goto(`/en/articles/${post.slug}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `عن المركز ${stamp}`,
    )
  })

  test('opens a page beneath another', async ({ page }) => {
    expect(pagePath).toBe(`আমাদের-কথা-${stamp}/ইতিহাস`)
    const response = await page.goto(`/en/${pagePath}`)
    expect(response?.status()).toBe(200)
    await expect(page.getByText('A page beneath it.')).toBeVisible()
  })

  test('opens an entry, whose contents lead to its heading', async ({
    page,
  }) => {
    const response = await page.goto(
      `/en/publications/${publicationSlug}/প্রথম-অধ্যায়`,
    )
    expect(response?.status()).toBe(200)
    await page
      .getByRole('navigation', { name: 'In this entry' })
      .getByRole('link', { name: 'দ্বিতীয় ভাগ' })
      .click()
    await expect(page.locator(':target')).toHaveText('দ্বিতীয় ভাগ')
  })
})
