import { AuthFixtures } from './fixtures/auth'
import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A biography has a page of its own: its address, its share tags and its
 * place in the sitemap, and a post's byline links to it.
 */
test.describe('a biography’s page', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  const person = async (status: 'draft' | 'published') => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('person')
    const doc = await payload.create({
      collection: 'biographies',
      data: {
        _status: status,
        biography: 'Ana kept the archive for thirty years.',
        name: `Ana ${slug}`,
        role: 'Archivist',
        slug,
      } as never,
      draft: status === 'draft',
      overrideAccess: true,
    })
    fixtures.track('biographies', doc.id)
    return { id: doc.id, name: `Ana ${slug}`, slug }
  }

  test('shows a published biography at its address, with its share tags', async ({
    context,
    page,
  }) => {
    // Through the server, so its own save drops the cached sitemap.
    await auth.signInAs(context, 'content:administrator')
    const slug = uniqueSlug('person')
    const created = await context.request.post('/api/biographies', {
      data: {
        _status: 'published',
        biography: 'Ana kept the archive for thirty years.',
        name: `Ana ${slug}`,
        role: 'Archivist',
        slug,
      },
    })
    expect(created.status(), 'biography created').toBe(201)
    fixtures.track('biographies', (await created.json()).doc.id)
    const ana = { name: `Ana ${slug}`, slug }
    const response = await page.goto(`/en/people/${ana.slug}`)
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ana.name)
    // The heading is the name; the facts beneath do not print it again.
    await expect(page.getByRole('main').getByText('Archivist')).toBeVisible()
    await expect(page.getByRole('main').getByText(ana.name)).toHaveCount(1)
    await expect(
      page.getByText('Ana kept the archive for thirty years.'),
    ).toBeVisible()
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`/en/people/${ana.slug}$`),
    )
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      new RegExp(ana.name),
    )
    const structured = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(structured.join('\n')).toContain('"@type":"Person"')

    const sitemap = await page.request.get('/sitemap.xml')
    expect(await sitemap.text()).toContain(`/en/people/${ana.slug}`)
  })

  test('has no page for a draft', async ({ page }) => {
    const draft = await person('draft')
    const response = await page.goto(`/en/people/${draft.slug}`)
    expect(response?.status()).toBe(404)
  })

  test('is where a post’s byline links', async ({ page }) => {
    const ana = await person('published')
    const payload = await getPayloadClient()
    const slug = uniqueSlug('post')
    const post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        byline: [ana.id],
        content: richText('A post by Ana.'),
        kind: 'article',
        slug,
        title: `E2E post ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', post.id)

    await page.goto(`/en/${post.path}`)
    const link = page.getByRole('link', { name: ana.name })
    await expect(link).toHaveAttribute('href', `/en/people/${ana.slug}`)
    await link.click()
    await expect(page).toHaveURL(new RegExp(`/en/people/${ana.slug}$`))
  })

  test('is reached from its old address once its slug changes', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    const ana = await person('published')
    const old = await page.goto(`/en/people/${ana.slug}`)
    expect(old?.status()).toBe(200)

    // Through the server, so its own save drops the cached rules.
    const slug = uniqueSlug('person')
    const renamed = await context.request.patch(`/api/biographies/${ana.id}`, {
      data: { _status: 'published', slug },
    })
    expect(renamed.status(), 'biography renamed').toBe(200)

    for (const locale of ['en', 'es']) {
      const answer = await page.request.get(`/${locale}/people/${ana.slug}`, {
        maxRedirects: 0,
      })
      expect(answer.status()).toBe(307)
      expect(answer.headers().location).toMatch(
        new RegExp(`/${locale}/people/${slug}$`),
      )
    }
    await page.goto(`/en/people/${ana.slug}`)
    await expect(page).toHaveURL(new RegExp(`/en/people/${slug}$`))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ana.name)
  })
})
