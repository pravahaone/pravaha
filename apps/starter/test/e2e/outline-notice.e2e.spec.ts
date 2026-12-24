import type { Post } from '@/payload-types'

import { AuthFixtures } from './fixtures/auth'
import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The panel tells an editor which headings break a post's outline, as the
 * text stands in the form. It is a notice: the post is saved with them.
 */
test.describe('the notice of headings that break the outline', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  const createPost = async (...headings: [level: number, text: string][]) => {
    const payload = await getPayloadClient()
    const content = richText<{ root: { children: object[] } }>('A text.')
    content.root.children.push(
      ...headings.map(([level, text]) => ({
        children: text ? [{ format: 0, text, type: 'text', version: 1 }] : [],
        direction: null,
        format: '',
        indent: 0,
        tag: `h${level}`,
        type: 'heading',
        version: 1,
      })),
    )
    const slug = uniqueSlug('outline')
    const post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: content as unknown as Post['content'],
        kind: 'article',
        slug,
        title: `Outline ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', post.id)
    return post
  }

  test('names each one, goes when it is mended, and keeps no post from being saved', async ({
    context,
    page,
  }) => {
    const post = await createPost([2, 'Hours'], [4, 'Summer'], [3, ''])
    await auth.signInAs(context, 'content:administrator')
    await page.goto(`/admin/collections/posts/${post.id}`)
    const skipped = page.getByText(
      '“Summer” is a Heading 4 with no Heading 3 before it.',
    )
    const empty = page.getByText('A Heading 3 has no text.')
    await expect(page.getByText('Headings to look at')).toBeVisible()
    await expect(skipped).toBeVisible()
    await expect(empty).toBeVisible()

    // The empty heading gets its words, and the form saves with the other.
    const saved = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/posts/${post.id}`) &&
        response.request().method() === 'PATCH',
    )
    await page.locator('[contenteditable="true"] h3').click()
    await page.keyboard.type('Winter')
    await expect(empty).toBeHidden()
    await expect(skipped).toBeVisible()
    expect((await saved).ok()).toBe(true)
  })

  test('is not there while the outline is right', async ({ context, page }) => {
    const post = await createPost([2, 'Hours'], [3, 'Summer'], [2, 'Fees'])
    await auth.signInAs(context, 'content:administrator')
    await page.goto(`/admin/collections/posts/${post.id}`)
    await expect(
      page.getByRole('textbox', { name: 'Note for editors' }),
    ).toBeVisible()
    await expect(page.getByText('Headings to look at')).toHaveCount(0)
  })
})
