import type { Locator, Page } from '@playwright/test'

import type { Page as SitePage, Post } from '@/payload-types'

import { AuthFixtures } from './fixtures/auth'
import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { dress, expectSound, turn, VIEWS } from './fixtures/screens'
import { expect, test } from './fixtures/test'

/**
 * A footnote is written in the panel where it is cited, and its number is
 * counted when the page is drawn: the reference and the note lead to each
 * other, in each language's own text. It needs a server built and started
 * with `E2E_FOOTNOTES=true`; the types and import map which that build writes
 * are not to be committed.
 */
test.describe('footnotes', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  const text = (value: string) => ({
    detail: 0,
    format: 0,
    mode: 'normal',
    style: '',
    text: value,
    type: 'text',
    version: 1,
  })
  const footnote = (value: string) => ({
    fields: {
      blockType: 'footnote',
      id: uniqueSlug('note').slice(-8).padStart(24, '0'),
      note: richText<{ root: { children: { children: object[] }[] } }>(value),
    },
    type: 'inlineBlock',
    version: 1,
  })
  const body = <T>(...paragraphs: object[][]): T => {
    const value = richText<{ root: { children: object[] } }>('')
    value.root.children = paragraphs.map((children) => ({
      children,
      direction: null,
      format: '',
      indent: 0,
      textFormat: 0,
      type: 'paragraph',
      version: 1,
    }))
    return value as T
  }
  const createPost = async (content: Post['content']) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('footnotes')
    const post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content,
        kind: 'article',
        slug,
        title: `Post with notes ${slug}`,
      },
      draft: false,
      locale: 'en',
      overrideAccess: true,
    })
    fixtures.track('posts', post.id)
    return post
  }
  const getReference = (page: Page, number: number) =>
    page.locator('sup').getByText(String(number), { exact: true })
  const getNotes = (page: Page) => page.locator('[role="doc-endnotes"] li')

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test.describe('in the panel', () => {
    const getEditor = (page: Page) =>
      page.locator('.rich-text-lexical [contenteditable="true"]').first()
    /** The marks of the footnotes in the text, by the start of their note. */
    const getMarks = (page: Page, name: RegExp | string = /^Footnote/) =>
      getEditor(page).getByRole('img', { exact: true, name })
    const getDrawer = (page: Page): Locator =>
      page.getByRole('dialog').filter({ hasText: 'Footnote' })
    /** Adds a footnote at the cursor through the editor's slash menu. */
    const addFootnote = async (page: Page, note: string) => {
      await page.keyboard.type('/footnote')
      await page
        .locator('.slash-menu-popup')
        .getByText('Footnote', { exact: true })
        .click()
      await writeNote(page, note)
    }
    /** Writes a note in the open drawer, over what it held, and saves it. */
    const writeNote = async (page: Page, note: string) => {
      const field = getDrawer(page).locator('[contenteditable="true"]')
      await field.click()
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.type(note)
      await expect(field).toHaveText(note)
      // Payload gives the words to the form in the browser's idle time, up to
      // half a second after the last key, and saves the form as it stands.
      await page.waitForTimeout(600)
      await getDrawer(page).getByRole('button', { name: /save/i }).click()
      await expect(getDrawer(page)).toBeHidden()
    }
    const publish = async (page: Page, id: string) => {
      const saved = page.waitForResponse(
        (response) =>
          response.url().includes(`/api/posts/${id}`) &&
          response.request().method() === 'PATCH' &&
          !response.url().includes('autosave=true'),
      )
      await page
        .getByRole('button', { name: /^publish/i })
        .first()
        .click()
      return await saved
    }

    test('an author adds one, changes its note and removes it', async ({
      context,
      page,
    }) => {
      const post = await createPost(richText<Post['content']>('A claim'))
      await auth.signInAs(context, 'content:administrator')
      await page.goto(`/admin/collections/posts/${post.id}`)
      await getEditor(page).getByText('A claim').click()
      await page.keyboard.press('End')
      await page.keyboard.type(' ')
      await addFootnote(page, 'A first source')
      await expect(getMarks(page, 'Footnote: A first source')).toHaveText('*')

      // The text goes on after it.
      await getEditor(page).click()
      await page.keyboard.press('ControlOrMeta+End')
      await page.keyboard.type(' and more.')

      // Words left unsaved do not show on the mark.
      await getMarks(page).first().click()
      await getDrawer(page).locator('[contenteditable="true"]').click()
      await page.keyboard.type('Never saved. ')
      await page.keyboard.press('Escape')
      await expect(getDrawer(page)).toBeHidden()
      await expect(getMarks(page, 'Footnote: A first source')).toBeVisible()

      await getMarks(page).first().click()
      await writeNote(page, 'A better source')
      await expect(getMarks(page, 'Footnote: A better source')).toBeVisible()
      expect((await publish(page, String(post.id))).ok()).toBe(true)

      await page.goto(`/en/articles/${post.slug}`)
      await expect(getReference(page, 1)).toBeVisible()
      await expect(getNotes(page)).toHaveCount(1)
      await expect(getNotes(page)).toContainText('A better source')
      await expect(page.getByText('and more.')).toBeVisible()

      await page.goto(`/admin/collections/posts/${post.id}`)
      // The mark goes as a letter does.
      await getEditor(page).getByText('and more.').click()
      await page.keyboard.press('Home')
      for (const _ of 'A claim ') await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Delete')
      await expect(getMarks(page)).toHaveCount(0)
      expect((await publish(page, String(post.id))).ok()).toBe(true)
      await page.goto(`/en/articles/${post.slug}`)
      await expect(page.getByText('and more.')).toBeVisible()
      await expect(page.locator('[role="doc-endnotes"]')).toHaveCount(0)
      await expect(page.locator('[role="doc-noteref"]')).toHaveCount(0)
    })

    test('one with no note is published, and no reader sees it', async ({
      context,
      page,
    }) => {
      const post = await createPost(
        body([text('A claim '), footnote('A source'), text(' here.')]),
      )
      await auth.signInAs(context, 'content:administrator')
      await page.goto(`/admin/collections/posts/${post.id}`)
      await getEditor(page).getByText('A claim').click()
      await page.keyboard.press('Home')
      await page.keyboard.type('/footnote')
      await page
        .locator('.slash-menu-popup')
        .getByText('Footnote', { exact: true })
        .click()
      // The author closes the note without writing it.
      await expect(getDrawer(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(getDrawer(page)).toBeHidden()
      await expect(getMarks(page, 'Footnote')).toHaveText('*…')
      expect((await publish(page, String(post.id))).ok()).toBe(true)
      await page.goto(`/en/articles/${post.slug}`)
      await expect(page.locator('[role="doc-noteref"]')).toHaveText(['1'])
      await expect(getNotes(page)).toHaveCount(1)
      await expect(getNotes(page)).toContainText('A source')
    })

    for (const [device, viewport] of [
      ['a phone', { height: 844, width: 390 }],
      ['a tablet', { height: 1180, width: 820 }],
    ] as const) {
      test.describe(`on ${device}`, () => {
        test.use({ hasTouch: true, isMobile: true, viewport })

        test('a finger opens the note from around its mark, and no line moves', async ({
          context,
          page,
        }) => {
          const post = await createPost(
            body(
              [text('A line above, its mark apart'), footnote('Top source')],
              [
                text('Two marks'),
                footnote('First source'),
                footnote('Second source'),
                text(' and the words that follow them on the line.'),
              ],
              [text('A line below, long enough to stand under the mark.')],
            ),
          )
          await auth.signInAs(context, 'content:administrator')
          await page.goto(`/admin/collections/posts/${post.id}`)
          const first = getMarks(page, 'Footnote: First source')
          const second = getMarks(page, 'Footnote: Second source')
          await expect(second).toBeVisible()
          await second.scrollIntoViewIfNeeded()

          const areas = getEditor(page).locator('[data-footnote-area]')
          const measureText = () =>
            getEditor(page)
              .locator('[data-lexical-text]')
              .evaluateAll((all) =>
                all.map((each) => {
                  const { height, width, x, y } = each.getBoundingClientRect()
                  return [x, y, width, height]
                }),
              )
          const area = (await areas.last().boundingBox())!
          expect(area.width).toBeGreaterThanOrEqual(44)
          expect(area.height).toBeGreaterThanOrEqual(44)
          // The toolbar over the first line leaves all of the area free.
          expect(
            await areas.first().evaluate((each) => {
              const { bottom, left, right, top } = each.getBoundingClientRect()
              const [x, y] = [(left + right) / 2, (top + bottom) / 2]
              return [
                [x, top + 1],
                [x, bottom - 1],
                [left + 1, y],
                [right - 1, y],
              ].map(([atX, atY]) =>
                each.parentElement!.contains(
                  document.elementFromPoint(atX!, atY!),
                ),
              )
            }),
          ).toEqual([true, true, true, true])
          const placed = await measureText()
          await areas.evaluateAll((all) =>
            all.forEach((each) => {
              each.style.display = 'none'
            }),
          )
          expect(await measureText()).toEqual(placed)
          await areas.evaluateAll((all) =>
            all.forEach((each) => each.style.removeProperty('display')),
          )
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
          ).toBeLessThanOrEqual(0)

          const [x, y] = [area.x + area.width / 2, area.y + area.height / 2]
          for (const [at, words] of [
            [{ x: x + 20, y }, 'Second source'],
            [{ x, y: y - 20 }, 'Second source'],
            [{ x, y: y + 20 }, 'Second source'],
          ] as const) {
            await page.touchscreen.tap(at.x, at.y)
            await expect(
              getDrawer(page).locator('[contenteditable="true"]'),
            ).toHaveText(words)
            await page.keyboard.press('Escape')
            await expect(getDrawer(page)).toBeHidden()
          }
          // The other mark lies in that area, and opens its own note.
          await first.tap()
          await expect(
            getDrawer(page).locator('[contenteditable="true"]'),
          ).toHaveText('First source')
          await page.keyboard.press('Escape')
          await expect(getDrawer(page)).toBeHidden()

          // Past the area, a tap is the text's.
          await page.touchscreen.tap(x + 40, y)
          await expect(getEditor(page)).toBeFocused()
          await expect(getDrawer(page)).toBeHidden()
        })
      })
    }

    test('a pasted copy is a footnote of its own', async ({
      context,
      page,
    }) => {
      const post = await createPost(
        body([text('A claim'), footnote('One source'), text(' here.')]),
      )
      await auth.signInAs(context, 'content:administrator')
      await page.goto(`/admin/collections/posts/${post.id}`)
      await expect(getMarks(page)).toHaveCount(1)
      await getEditor(page).getByText('here.').click()
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.press('ControlOrMeta+c')
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Enter')
      await page.keyboard.press('ControlOrMeta+v')
      await expect(getMarks(page)).toHaveCount(2)
      await getMarks(page).last().click()
      await writeNote(page, 'Another source')
      await expect(getMarks(page, 'Footnote: One source')).toHaveCount(1)
      expect((await publish(page, String(post.id))).ok()).toBe(true)
      await page.goto(`/en/articles/${post.slug}`)
      await expect(getNotes(page)).toHaveCount(2)
      await expect(getNotes(page).nth(0)).toContainText('One source')
      await expect(getNotes(page).nth(1)).toContainText('Another source')
    })
  })

  test('the reference and the note lead to each other, by keyboard too', async ({
    page,
  }) => {
    const filler = Array.from({ length: 40 }, () => [text('A paragraph.')])
    const post = await createPost(
      body(
        [text('One'), footnote('First source'), text(' and')],
        [text('two'), footnote('Second source'), text('.')],
        ...filler,
      ),
    )
    await page.goto(`/en/articles/${post.slug}`)
    await expect(getNotes(page)).toHaveCount(2)
    await expect(
      page.getByRole('heading', { exact: true, name: 'Notes' }),
    ).toBeAttached()
    await getReference(page, 2).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#fn\.2$/)
    await expect(getNotes(page).nth(1)).toBeInViewport()
    // The next stop of the Tab key is the link back from the same note.
    await page.keyboard.press('Tab')
    const back = page.getByLabel('Back to reference 2')
    await expect(back).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#fnref\.2$/)
    await expect(getReference(page, 2)).toBeInViewport()
  })

  test('are sound at every size and in every look', async ({ page }) => {
    const cited = footnote('First source, ')
    cited.fields.note.root.children[0]!.children.push({
      children: [text('online')],
      direction: null,
      fields: {
        linkType: 'custom',
        newTab: false,
        url: 'https://example.org/source',
      },
      format: '',
      indent: 0,
      type: 'link',
      version: 3,
    })
    const post = await createPost(
      body(
        [text('One'), cited, text(' and')],
        [text('two'), footnote('Second source'), text('.')],
      ),
    )
    for (const { look, name, size } of VIEWS) {
      await dress(page, size, look)
      await page.goto(`/en/articles/${post.slug}`)
      await turn(page, look)
      await expect(getNotes(page)).toHaveCount(2)
      await expect(page.getByRole('link', { name: 'online' })).toHaveCSS(
        'text-decoration-line',
        'underline',
      )
      await expectSound(page, name)
    }
  })

  test('each language has its own notes', async ({ page }) => {
    const post = await createPost(
      body([text('A claim'), footnote('A source'), text('.')]),
    )
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'posts',
      data: {
        _status: 'published',
        content: body<Post['content']>([
          text('Una afirmación'),
          footnote('Una fuente'),
          text(' y otra'),
          footnote('Otra fuente'),
        ]),
        title: 'Entrada con notas',
      },
      id: post.id,
      locale: 'es',
      overrideAccess: true,
    })
    await page.goto(`/en/articles/${post.slug}`)
    await expect(getNotes(page)).toHaveCount(1)
    await expect(getNotes(page)).toContainText('A source')
    await page.goto(`/es/articles/${post.slug}`)
    await expect(
      page.getByRole('heading', { exact: true, name: 'Notas' }),
    ).toBeVisible()
    await expect(getNotes(page)).toHaveCount(2)
    await expect(getNotes(page).nth(1)).toContainText('Otra fuente')
    await expect(page.getByLabel('Volver a la referencia 2')).toBeVisible()
  })

  test('a page of several texts counts them once, and lists them at its end', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('footnotes')
    const column = (value: string, note: string) => ({
      richText: body<
        NonNullable<
          Extract<
            SitePage['layout'][number],
            { blockType: 'content' }
          >['columns']
        >[number]['richText']
      >([text(value), footnote(note)]),
      size: 'half' as const,
    })
    const doc = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'content',
            columns: [
              column('Left', 'Source one'),
              column('Right', 'Source two'),
            ],
          },
          { blockType: 'content', columns: [column('Below', 'Source three')] },
        ],
        slug,
        title: `Page with notes ${slug}`,
      },
      draft: false,
      locale: 'en',
      overrideAccess: true,
    })
    fixtures.track('pages', doc.id)
    await page.goto(`/en/${slug}`)
    await expect(page.locator('[role="doc-noteref"]')).toHaveText([
      '1',
      '2',
      '3',
    ])
    await expect(page.locator('[role="doc-endnotes"]')).toHaveCount(1)
    await expect(getNotes(page)).toContainText([
      'Source one',
      'Source two',
      'Source three',
    ])
    const ids = await page
      .locator('[id^="fn"]')
      .evaluateAll((all) => all.map(({ id }) => id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
