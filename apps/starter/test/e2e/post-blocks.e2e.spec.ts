import sharp from 'sharp'

import type { Post } from '@/payload-types'

import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/** A block node as the editor writes it into rich text. */
const block = (fields: Record<string, unknown>) => ({
  fields,
  format: '',
  type: 'block',
  version: 2,
})

/**
 * A block set in a post's text keeps its own look. The text's typography
 * styles what was typed, its paragraphs, lists and quotations, and not a
 * gallery's grid, a list of files or a quote placed among them.
 */
test.describe('blocks in a post’s text', () => {
  const fixtures = new Fixtures()
  let path: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const bytes = await sharp({
      create: { background: '#3a6ea5', channels: 3, height: 600, width: 800 },
    })
      .jpeg()
      .toBuffer()
    const pictures: (number | string)[] = []
    for (const number of [1, 2, 3]) {
      const picture = await payload.create({
        collection: 'media',
        data: { alt: `Picture ${number}` },
        file: {
          data: bytes,
          mimetype: 'image/jpeg',
          name: `${uniqueSlug('post-blocks')}.jpg`,
          size: bytes.length,
        },
        overrideAccess: true,
      })
      fixtures.track('media', picture.id)
      pictures.push(picture.id)
    }

    const content = richText<{ root: { children: unknown[] } }>(
      'Text before the blocks.',
    )
    content.root.children.push(
      block({
        blockType: 'gallery',
        columns: '3',
        pictures: pictures.map((image) => ({ image })),
      }),
      block({
        blockType: 'documents',
        heading: 'Files',
        items: [{ file: pictures[0], label: 'A file in a post' }],
      }),
      block({
        attribution: 'A member',
        blockType: 'quote',
        text: 'A saying set in a post.',
      }),
      block({
        blockType: 'cta',
        links: [{ link: { label: 'Give', type: 'custom', url: '/donation' } }],
        richText: richText('Help us keep the doors open.'),
      }),
    )
    const slug = uniqueSlug('post-blocks')
    const post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: content as Post['content'],
        kind: 'article',
        slug,
        title: `Post with blocks ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', post.id)
    path = `/en/articles/${slug}`
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('a gallery keeps its pictures side by side, with no list marker', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1280 })
    await page.goto(path)
    const pictures = page.locator('.payload-richtext li:has(figure)')
    await expect(pictures).toHaveCount(3)

    const drawn = await pictures.evaluateAll((items) =>
      items.map((item) => ({
        marker: getComputedStyle(item).listStyleType,
        top: Math.round(item.getBoundingClientRect().top),
      })),
    )
    expect(new Set(drawn.map(({ top }) => top)).size).toBe(1)
    expect(drawn.map(({ marker }) => marker)).toEqual(['none', 'none', 'none'])
    expect(
      await pictures
        .first()
        .evaluate(
          (item) => getComputedStyle(item.parentElement!).paddingInlineStart,
        ),
    ).toBe('0px')
  })

  test('a list of files is not indented as a typed list is', async ({
    page,
  }) => {
    await page.goto(path)
    const file = page
      .locator('.payload-richtext li')
      .filter({ hasText: 'A file in a post' })
    await expect(file).toBeVisible()
    expect(
      await file.evaluate((item) => ({
        indent: getComputedStyle(item.parentElement!).paddingInlineStart,
        marker: getComputedStyle(item).listStyleType,
      })),
    ).toEqual({ indent: '0px', marker: 'none' })
  })

  test('a call to action keeps its button and stands apart from the text', async ({
    page,
  }) => {
    await page.goto(path)
    const button = page
      .locator('.payload-richtext')
      .getByRole('link', { exact: true, name: 'Give' })
    await expect(button).toBeVisible()
    const drawn = await button.evaluate((link) => {
      const probe = document.createElement('i')
      probe.className = 'text-primary-foreground'
      link.append(probe)
      const label = getComputedStyle(probe).color
      probe.remove()
      const card = link.closest('.bg-card')!.parentElement!
      return {
        labelIsTheButtons: getComputedStyle(link).color === label,
        line: getComputedStyle(link).textDecorationLine,
        space: getComputedStyle(card).marginTop,
      }
    })
    expect(drawn).toEqual({
      labelIsTheButtons: true,
      line: 'none',
      space: '32px',
    })
  })

  test('a quote has one bar at its side, its own', async ({ page }) => {
    await page.goto(path)
    const words = page
      .locator('.payload-richtext blockquote')
      .filter({ hasText: 'A saying set in a post.' })
    await expect(words).toBeVisible()
    expect(
      await words.evaluate((quotation) => ({
        figure: getComputedStyle(quotation.closest('figure')!)
          .borderInlineStartWidth,
        words: getComputedStyle(quotation).borderInlineStartWidth,
      })),
    ).toEqual({ figure: '4px', words: '0px' })
  })
})
