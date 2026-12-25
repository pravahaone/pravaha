import type { Page } from '@playwright/test'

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
 * A term marked in a text shows its meaning beside the word, and leads to
 * its entry on the glossary page. The trigger is a link where the popover
 * expects a button, so the popover's own behavior is held here: it opens on
 * hover, tap, click, Enter and Space, closes on Escape, on a press outside
 * and when a link in it is followed, and gives focus back.
 */
test.describe('a term of the glossary', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()
  const name = uniqueSlug('term')
  const word = 'ICMP'
  const meaning = `The messages a network sends about itself (${name}).`
  let path: string
  let entry: { id: number | string; slug: string }
  let more: string

  const text = (value: string) => ({
    format: 0,
    text: value,
    type: 'text',
    version: 1,
  })
  const mark = (value: string, id: number | string) => ({
    children: [text(value)],
    direction: null,
    fields: {
      doc: { relationTo: 'glossary', value: id },
      linkType: 'internal',
      newTab: false,
    },
    format: '',
    indent: 0,
    type: 'link',
    version: 3,
  })
  const createEntry = async (data: object) => {
    const payload = await getPayloadClient()
    const doc = await payload.create({
      collection: 'glossary',
      data: { _status: 'published', ...data } as never,
      draft: false,
      locale: 'en',
      overrideAccess: true,
    })
    fixtures.track('glossary', doc.id)
    return doc
  }
  /** Creates a post of paragraphs, and returns its path without a locale. */
  const createPost = async (paragraphs: object[][]) => {
    const payload = await getPayloadClient()
    const content = richText<{ root: { children: object[] } }>('Before.')
    content.root.children.push(
      ...paragraphs.map((children) => ({
        children,
        direction: 'ltr',
        format: '',
        indent: 0,
        textFormat: 0,
        type: 'paragraph',
        version: 1,
      })),
    )
    const slug = uniqueSlug('terms')
    const post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: content as unknown as Post['content'],
        kind: 'article',
        slug,
        title: `Post with a term ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', post.id)
    return `/articles/${slug}`
  }
  const getTerm = (page: Page) => page.getByRole('button', { name: word })
  const getBox = (page: Page) => page.getByRole('dialog')
  /** Waits until the box is where it stays. */
  const finishMotion = (page: Page) =>
    getBox(page).evaluate(async (element) => {
      await Promise.all(element.getAnimations().map(({ finished }) => finished))
    })
  /** Opens a page, and waits until its terms answer more than a link does. */
  const open = async (page: Page, address: string) => {
    await page.goto(address)
    await page.waitForFunction(() => {
      const term = document.querySelector('a[aria-haspopup="dialog"]')
      return (
        term &&
        Object.keys(term).some((property) =>
          property.startsWith('__reactProps'),
        )
      )
    })
  }

  test.beforeAll(async () => {
    more = await createPost([[text('More about networks.')]])
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'posts',
      overrideAccess: true,
      where: { slug: { equals: more.split('/').at(-1) } },
    })
    entry = await createEntry({
      expansion: 'Internet Control Message Protocol',
      meaning,
      page: { relationTo: 'posts', value: docs[0]!.id },
      slug: name,
      term: `ICMP ${name}`,
    })
    path = await createPost([
      [text('A host answers with '), mark(word, entry.id), text(' at once.')],
    ])
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('opens on hover after a moment, and stays while the pointer is on the box', async ({
    page,
  }) => {
    await open(page, `/en${path}`)
    await getTerm(page).hover()
    await expect(getBox(page)).toBeVisible()
    await expect(getBox(page)).toContainText(meaning)
    await finishMotion(page)
    // The mouse itself: `hover()` scrolls the page under the pointer.
    const box = (await getBox(page).boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: 10,
    })
    await page.waitForTimeout(600)
    await expect(getBox(page)).toBeVisible()
    await page.mouse.move(2, 2)
    await expect(getBox(page)).toBeHidden()
  })

  test('has the word’s name and the box’s, for a screen reader', async ({
    page,
  }) => {
    await open(page, `/en${path}`)
    await expect(getTerm(page)).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(getTerm(page)).toHaveAttribute('aria-expanded', 'false')
    await getTerm(page).click()
    await expect(getTerm(page)).toHaveAttribute('aria-expanded', 'true')
    const box = page.getByRole('dialog', { name: `ICMP ${name}` })
    await expect(box).toBeVisible()
    // The box adds no heading to the page's outline.
    await expect(box.getByRole('heading')).toHaveCount(0)
    await expect(box).toHaveAccessibleDescription(meaning)
    await expect(box).toContainText('Internet Control Message Protocol')
  })

  test('keeps the address on a plain click, and opens the glossary page with a key held', async ({
    context,
    page,
  }) => {
    await open(page, `/en${path}`)
    const address = page.url()
    await getTerm(page).click()
    await expect(getBox(page)).toBeVisible()
    expect(page.url()).toBe(address)
    await page.keyboard.press('Escape')
    await expect(getBox(page)).toBeHidden()

    for (const key of ['ControlOrMeta', 'Shift'] as const) {
      const opened = context.waitForEvent('page')
      await getTerm(page).click({ modifiers: [key] })
      await expect(await opened).toHaveURL(new RegExp(`/en/glossary#${name}$`))
      expect(page.url()).toBe(address)
      await expect(getBox(page)).toBeHidden()
    }
  })

  for (const key of ['Enter', 'Space']) {
    test(`opens on ${key}, and Escape gives focus back to the word`, async ({
      page,
    }) => {
      await open(page, `/en${path}`)
      await getTerm(page).focus()
      await page.keyboard.press(key)
      await expect(getBox(page)).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await page.keyboard.press('Escape')
      await expect(getBox(page)).toBeHidden()
      await expect(getTerm(page)).toBeFocused()
    })
  }

  test('closes on a click elsewhere, and when its link is followed', async ({
    page,
  }) => {
    await open(page, `/en${path}`)
    await getTerm(page).click()
    await expect(getBox(page)).toBeVisible()
    await page.getByText('Before.').click()
    await expect(getBox(page)).toBeHidden()

    await getTerm(page).click()
    await getBox(page).getByRole('link', { name: 'Read more' }).click()
    await expect(page).toHaveURL(new RegExp(`/en${more}$`))
    await expect(getBox(page)).toBeHidden()
  })

  test('is dotted in the text’s own color, and plain in print', async ({
    page,
  }) => {
    await open(page, `/en${path}`)
    const read = () =>
      getTerm(page).evaluate((element) => {
        const own = getComputedStyle(element)
        const around = getComputedStyle(element.parentElement!)
        return {
          line: own.textDecorationLine,
          same:
            own.color === around.color && own.fontWeight === around.fontWeight,
          style: own.textDecorationStyle,
          thickness: own.textDecorationThickness,
        }
      })
    expect(await read()).toEqual({
      line: 'underline',
      same: true,
      style: 'dotted',
      thickness: '1px',
    })
    await page.emulateMedia({ media: 'print' })
    expect((await read()).line).toBe('none')
  })

  test('has no motion for a reader who asks for none', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, `/en${path}`)
    await getTerm(page).click()
    await expect(getBox(page)).toBeVisible()
    expect(
      await getBox(page).evaluate(
        (element) => getComputedStyle(element).animationName,
      ),
    ).toBe('none')
  })

  test('is in the default language, and says so, where the page’s has none', async ({
    page,
  }) => {
    await open(page, `/es${path}`)
    await getTerm(page).click()
    await expect(getBox(page)).toHaveAttribute('lang', 'en')
    await expect(
      getBox(page).getByRole('link', { name: 'Leer más' }),
    ).toHaveAttribute('lang', 'es')
  })

  test('is in the page’s language once it is written there', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    const own = await createEntry({
      meaning: 'How a plant makes food from light.',
      slug: uniqueSlug('photosynthesis'),
      term: 'Photosynthesis',
    })
    // Through the server, so its save drops the cached glossary page.
    const saved = await context.request.patch(
      `/api/glossary/${own.id}?locale=es`,
      {
        data: {
          _status: 'published',
          meaning: 'Cómo una planta hace alimento con la luz.',
          term: 'Fotosíntesis',
        },
      },
    )
    expect(saved.status(), 'entry saved').toBe(200)
    const post = await createPost([[mark('Fotosíntesis', own.id)]])
    await open(page, `/es${post}`)
    await page.getByRole('button', { name: 'Fotosíntesis' }).click()
    await expect(getBox(page)).toContainText('Cómo una planta')
    await expect(getBox(page)).not.toHaveAttribute('lang')
    await page.goto(`/es/glossary#${own.slug}`)
    await expect(page.locator(`dfn[id="${own.slug}"]`)).toHaveText(
      'Fotosíntesis',
    )
  })

  test('shows a change to its entry on a page already cached', async ({
    context,
    page,
  }) => {
    const own = await createEntry({
      meaning: 'Before the change.',
      slug: uniqueSlug('changed'),
      term: 'Latency',
    })
    const post = await createPost([[mark('latency', own.id)]])
    const latency = page.getByRole('button', { name: 'latency' })
    await open(page, `/en${post}`)
    await latency.click()
    await expect(getBox(page)).toContainText('Before the change.')
    await auth.signInAs(context, 'content:administrator')
    const saved = await context.request.patch(`/api/glossary/${own.id}`, {
      data: { _status: 'published', meaning: 'After the change.' },
    })
    expect(saved.status(), 'entry saved').toBe(200)
    await open(page, `/en${post}`)
    await latency.click()
    await expect(getBox(page)).toContainText('After the change.')
  })

  test('is the plain word while its entry is a draft', async ({ page }) => {
    const payload = await getPayloadClient()
    const draft = await payload.create({
      collection: 'glossary',
      data: {
        _status: 'draft',
        meaning: 'Not ready.',
        slug: uniqueSlug('draft'),
        term: 'Unready',
      } as never,
      draft: true,
      locale: 'en',
      overrideAccess: true,
    })
    fixtures.track('glossary', draft.id)
    const post = await createPost([[mark('unready word', draft.id)]])
    await page.goto(`/en${post}`)
    await expect(page.getByText('unready word')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'unready word' }),
    ).toHaveCount(0)
    expect(await page.content()).not.toContain('Not ready.')
  })

  test('has its entry on the glossary page, where the word leads', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    const saved = await context.request.patch(`/api/glossary/${entry.id}`, {
      data: { _status: 'published', term: `ICMP ${name}` },
    })
    expect(saved.status(), 'entry saved').toBe(200)
    await open(page, `/en${path}`)
    await expect(getTerm(page)).toHaveAttribute('href', `/en/glossary#${name}`)
    const response = await page.goto(`/en/glossary#${name}`)
    expect(response?.status()).toBe(200)
    const term = page.locator(`dfn[id="${name}"]`)
    await expect(term).toBeInViewport()
    await expect(
      page.getByRole('link', { name: `Read more about ICMP ${name}` }),
    ).toHaveAttribute('href', `/en${more}`)
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('is a link to its entry', async ({ page }) => {
      await page.goto(`/en${path}`)
      await page.locator(`a[href="/en/glossary#${name}"]`).click()
      await expect(page).toHaveURL(new RegExp(`/en/glossary#${name}$`))
    })
  })

  test.describe('on a phone', () => {
    test.use({ hasTouch: true, viewport: { height: 640, width: 320 } })

    test('opens on one tap and stays open, and a tap elsewhere closes it', async ({
      page,
    }) => {
      await open(page, `/en${path}`)
      await getTerm(page).tap()
      await expect(getBox(page)).toBeVisible()
      await page.waitForTimeout(800)
      await expect(getBox(page)).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await page.getByText('Before.').tap()
      await expect(getBox(page)).toBeHidden()
    })

    for (const size of ['100%', '200%']) {
      test(`keeps 16px from the screen’s edges, with text at ${size}`, async ({
        page,
      }) => {
        // The word at the right edge of its line.
        const edge = await createPost([[text('Send '), mark(word, entry.id)]])
        await open(page, `/en${edge}`)
        await page.evaluate((fontSize) => {
          document.documentElement.style.fontSize = fontSize
        }, size)
        await getTerm(page).evaluate((element) => {
          element.parentElement!.style.textAlign = 'right'
        })
        await getTerm(page).tap()
        await expect(getBox(page)).toBeVisible()
        await finishMotion(page)
        const box = (await getBox(page).boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(16)
        expect(box.x + box.width).toBeLessThanOrEqual(320 - 16)
        expect(box.y).toBeGreaterThanOrEqual(16)
        expect(box.y + box.height).toBeLessThanOrEqual(640 - 16)
      })
    }
  })

  test('opens the terms of a page that marks thirty', async ({ page }) => {
    const post = await createPost(
      Array.from({ length: 30 }, (_, index) => [
        mark(`Word ${index + 1}.`, entry.id),
      ]),
    )
    await open(page, `/en${post}`)
    const terms = page.locator(`a[href="/en/glossary#${name}"]`)
    await expect(terms).toHaveCount(30)
    for (const index of [0, 14, 29]) {
      await terms.nth(index).click()
      await expect(getBox(page)).toHaveCount(1)
      await expect(getBox(page)).toContainText(meaning)
      await page.keyboard.press('Escape')
      await expect(getBox(page)).toHaveCount(0)
    }
  })
})
