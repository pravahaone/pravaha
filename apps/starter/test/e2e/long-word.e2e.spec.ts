import sharp from 'sharp'

import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test, type Page } from './fixtures/test'

// One long word, as a language that joins its nouns writes them.
const WORD = 'Donaudampfschifffahrtsgesellschaftskapitän'
const PHONE = { height: 844, width: 390 }
const DESKTOP = { height: 900, width: 1280 }
const HEROES = ['highImpact', 'mediumImpact', 'lowImpact', 'none'] as const

const text = (words: string) => ({
  type: 'text',
  detail: 0,
  format: 0,
  mode: 'normal',
  style: '',
  text: words,
  version: 1,
})

/** Rich text of one heading, as the editor writes it. */
const heading = (words: string) => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'heading',
        children: [text(words)],
        direction: 'ltr',
        format: '',
        indent: 0,
        tag: 'h2',
        version: 1,
      },
    ],
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  },
})

/**
 * Where the word is drawn on the page: how far it runs past the box it is
 * set in, and where its right edge is. A place that is not drawn, a closed
 * menu or the page's data, has no box and is left out.
 */
const drawn = (page: Page) =>
  page.evaluate((word) => {
    const found: { over: number; right: number; tag: string }[] = []
    const walker = document.createTreeWalker(document.body, 4)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.includes(word)) continue
      let box = node.parentElement
      while (box && getComputedStyle(box).display.startsWith('inline')) {
        box = box.parentElement
      }
      if (!box) continue
      const around = box.getBoundingClientRect()
      if (around.width === 0) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const words = range.getBoundingClientRect()
      found.push({
        over: Math.max(0, Math.round(words.right - around.right)),
        right: Math.round(words.right),
        tag: box.tagName.toLowerCase(),
      })
    }
    return found
  }, WORD)

const sideways = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )

/**
 * A word with no space that is longer than its line is broken, wherever a
 * person types a title or a heading: it does not run out of its box, and
 * the page does not scroll sideways.
 */
test.describe('a word longer than its line', () => {
  const fixtures = new Fixtures()
  const heroes: Record<string, string> = {}
  let blocks: string
  let post: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const bytes = await sharp({
      create: { background: '#3a6ea5', channels: 3, height: 900, width: 1600 },
    })
      .jpeg()
      .toBuffer()
    const picture = await payload.create({
      collection: 'media',
      data: { alt: 'A picture' },
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${uniqueSlug('long-word')}.jpg`,
        size: bytes.length,
      },
      overrideAccess: true,
    })
    fixtures.track('media', picture.id)

    const postSlug = uniqueSlug('long-word')
    const written = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: richText('A post with a long word in its title.'),
        heroImage: picture.id,
        kind: 'article',
        // A listing takes a post's picture from here; the gallery view
        // leaves out an item that has none.
        meta: { image: picture.id },
        slug: postSlug,
        title: `${WORD} ${postSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', written.id)
    post = `/en/articles/${postSlug}`

    for (const type of HEROES) {
      const slug = uniqueSlug('long-word')
      const page = await payload.create({
        collection: 'pages',
        data: {
          _status: 'published',
          hero: {
            type,
            ...(type === 'highImpact' || type === 'mediumImpact'
              ? { media: picture.id }
              : {}),
          },
          layout: [{ blockType: 'content', columns: [] }],
          slug,
          title: `${WORD} ${slug}`,
        } as never,
        draft: false,
        overrideAccess: true,
      })
      fixtures.track('pages', page.id)
      heroes[type] = `/en/${slug}`
    }

    const listing = (view: string) => ({
      blockType: 'listing',
      populateBy: 'selection',
      selectedDocs: [{ relationTo: 'posts', value: written.id }],
      view,
    })
    const slug = uniqueSlug('long-word')
    const page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'content',
            columns: [{ richText: heading(WORD), size: 'full' }],
          },
          {
            blockType: 'cta',
            links: [
              {
                link: {
                  appearance: 'default',
                  label: 'Join us',
                  type: 'custom',
                  url: '/en',
                },
              },
            ],
            richText: heading(WORD),
          },
          {
            blockType: 'documents',
            heading: WORD,
            items: [{ file: picture.id, label: WORD }],
          },
          listing('cards'),
          listing('timeline'),
          listing('gallery'),
        ],
        slug,
        title: `Blocks ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)
    blocks = `/en/${slug}`
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  for (const type of HEROES) {
    test(`is broken in a page’s title, hero ${type}`, async ({ page }) => {
      await page.setViewportSize(PHONE)
      await page.goto(heroes[type]!)
      await expect(page.getByRole('heading', { level: 1 })).toContainText(WORD)

      expect(await sideways(page)).toBe(0)
      for (const place of await drawn(page)) {
        expect(place, JSON.stringify(place)).toMatchObject({ over: 0 })
        expect(place.right, JSON.stringify(place)).toBeLessThanOrEqual(
          PHONE.width,
        )
      }
    })
  }

  for (const screen of [PHONE, DESKTOP]) {
    test(`is broken in a post’s title, ${screen.width} wide`, async ({
      page,
    }) => {
      await page.setViewportSize(screen)
      await page.goto(post)
      await expect(page.getByRole('heading', { level: 1 })).toContainText(WORD)

      expect(await sideways(page)).toBe(0)
      for (const place of await drawn(page)) {
        expect(place, JSON.stringify(place)).toMatchObject({ over: 0 })
        expect(place.right, JSON.stringify(place)).toBeLessThanOrEqual(
          screen.width,
        )
      }
    })
  }

  test('is broken in a heading, a call to action, a list of files and a listing’s cards', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    await page.goto(blocks)
    await expect(page.getByText(WORD).first()).toBeVisible()

    const places = await drawn(page)
    // The heading, the call to action, the files' heading and label, and
    // the post's title in three listing views.
    expect(places.length, JSON.stringify(places)).toBeGreaterThanOrEqual(7)
    expect(await sideways(page)).toBe(0)
    for (const place of places) {
      expect(place, JSON.stringify(place)).toMatchObject({ over: 0 })
      expect(place.right, JSON.stringify(place)).toBeLessThanOrEqual(
        PHONE.width,
      )
    }
  })
})
