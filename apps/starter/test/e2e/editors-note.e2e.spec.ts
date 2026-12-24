import type { Page, Post } from '@/payload-types'

import { AuthFixtures } from './fixtures/auth'
import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * What editors note on a page or a post is for them alone. The field's read
 * rule keeps it out of the API; code that reads without that rule is held
 * here by what it makes: the published page, the feed and the email.
 */
test.describe('a note for editors', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()
  const secret = uniqueSlug('note')
  const slug = uniqueSlug('noted')
  let post: Post
  let page: Page

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const tag = await payload.create({
      collection: 'tags',
      data: {
        newsletter: { frequency: 'immediate', subscribable: true },
        slug,
        title: `Noted ${slug}`,
      },
      overrideAccess: true,
    })
    fixtures.track('tags', tag.id)
    post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: richText<Post['content']>('What everyone reads.'),
        kind: 'article',
        note: `Do not publish before Monday: ${secret}`,
        slug,
        tags: [tag.id],
        title: `Noted post ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', post.id)
    page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'content',
            columns: [
              {
                richText: richText('What everyone reads.'),
                size: 'full',
              },
            ],
          },
        ],
        note: `Ask first: ${secret}`,
        slug,
        title: `Noted page ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'issues',
      overrideAccess: true,
      where: { 'source.value': { equals: post.id } },
    })
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('is not on the published page, in the feed or in a visitor’s API answer', async ({
    request,
  }) => {
    for (const address of [
      `/en/${slug}`,
      `/en/articles/${slug}`,
      `/es/articles/${slug}`,
      `/en/feeds/tags/${slug}`,
      `/api/posts/${post.id}?depth=2`,
      `/api/pages/${page.id}?depth=2&draft=true`,
    ]) {
      const response = await request.get(address)
      expect(response.status(), address).toBe(200)
      const body = await response.text()
      expect(body, address).toContain(slug)
      expect(body, address).not.toContain(secret)
    }
  })

  test('is not told to a visitor who filters by it', async ({ request }) => {
    const ask = async (word: string) => {
      const response = await request.get(
        `/api/posts?where[note][like]=${word}&where[slug][equals]=${slug}`,
      )
      return { body: await response.text(), status: response.status() }
    }
    const right = await ask(secret)
    expect(right.status).toBe(400)
    expect(right).toEqual(await ask('nothing-holds-this'))
  })

  test('is not in the email the post is sent as', async ({ context }) => {
    await auth.signInAsAdmin(context)
    const preview = await context.request.post('/api/issues/test', {
      data: { collection: 'posts', id: post.id, locale: 'en', preview: true },
    })
    expect(preview.status()).toBe(200)
    const message = await preview.text()
    expect(message).toContain('What everyone reads.')
    expect(message).not.toContain(secret)
  })

  test('is read and changed in the admin panel', async ({
    context,
    page: view,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    await view.goto(`/admin/collections/posts/${post.id}`)
    const note = view.getByRole('textbox', { name: 'Note for editors' })
    await expect(note).toHaveValue(new RegExp(secret))
    const saved = view.waitForResponse(
      (response) =>
        response.url().includes(`/api/posts/${post.id}`) &&
        response.request().method() === 'PATCH',
    )
    await note.fill(`Settled: ${secret}`)
    expect((await saved).ok()).toBe(true)
  })
})
