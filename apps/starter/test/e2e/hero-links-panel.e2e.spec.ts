import sharp from 'sharp'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

const LABELS = ['See the spring fair', 'Read the fair notes']

/**
 * The panel offers a hero's links only for a hero that draws them. The low
 * impact hero draws none, so the field is not shown for it. Links a page
 * already holds are not lost: a save from the panel keeps them, also when the
 * page is opened with the field hidden, and they are offered again when the
 * hero changes back.
 */
test.describe('a hero’s links in the panel', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let id: number | string
  let path: string
  let title: string

  const links = async () => {
    const payload = await getPayloadClient()
    const page = await payload.findByID({
      collection: 'pages',
      depth: 0,
      id,
      locale: 'en',
      overrideAccess: true,
    })
    return {
      labels: (page.hero.links ?? []).map(({ link }) => link.label),
      title: page.title,
      type: page.hero.type,
    }
  }

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const bytes = await sharp({
      create: { background: '#3a6ea5', channels: 3, height: 900, width: 1600 },
    })
      .jpeg()
      .toBuffer()
    const picture = await payload.create({
      collection: 'media',
      data: { alt: 'A hero picture' },
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${uniqueSlug('hero-panel')}.jpg`,
        size: bytes.length,
      },
      overrideAccess: true,
    })
    fixtures.track('media', picture.id)

    const slug = uniqueSlug('hero-panel')
    const page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: {
          links: LABELS.map((label, index) => ({
            link: {
              appearance: index === 0 ? 'default' : 'outline',
              label,
              type: 'custom',
              url: '/en',
            },
          })),
          media: picture.id,
          type: 'highImpact',
        },
        layout: [{ blockType: 'content', columns: [] }],
        slug,
        title: (title = `Hero panel ${slug}`),
      } as never,
      draft: false,
      locale: 'en',
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)
    id = page.id
    path = `/en/${slug}`
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('are hidden for the low impact hero, kept by a save, and shown again', async ({
    context,
    page,
  }) => {
    // Three saves in the panel and two looks at the site: slow on a busy box.
    test.setTimeout(240_000)
    await auth.signInAsAdmin(context)
    await page.goto(`/admin/collections/pages/${id}?locale=en`)
    await page.getByRole('tab', { name: 'Hero' }).click()
    const field = page.locator('#field-hero__links')
    const pick = async (type: string) => {
      await page.locator('#field-hero__type .rs__control').click()
      await page.locator('.rs__option').filter({ hasText: type }).click()
    }
    // The pages save themselves as a draft a moment after each edit. A press
    // on the save button while the panel is busy with that was seen to be
    // lost when the machine is loaded. So an edit waits for its own draft
    // save, and the button is pressed again until the page is stored as said.
    const editAndSave = async (
      edit: () => Promise<void>,
      stored: Awaited<ReturnType<typeof links>>,
    ) => {
      const drafted = page.waitForResponse(
        (response) =>
          response.request().method() === 'PATCH' &&
          response.url().includes(`/api/pages/${id}`) &&
          response.url().includes('autosave=true'),
      )
      await edit()
      await drafted
      await expect(async () => {
        await page
          .locator('#action-save')
          .click({ timeout: 5_000 })
          // Not pressable once the page is saved: the read below decides.
          .catch(() => undefined)
        await expect.poll(links, { timeout: 10_000 }).toEqual(stored)
      }).toPass({ timeout: 90_000 })
    }

    // A high impact hero draws its links, so the panel offers them.
    await expect(field).toBeVisible()
    await expect(page.locator('#hero-links-row-0')).toBeVisible()
    await expect(page.locator('#hero-links-row-1')).toBeVisible()

    // Saved as a low impact page, it still holds both links.
    await editAndSave(
      async () => {
        await pick('Low Impact')
        await expect(field).toHaveCount(0, { timeout: 30_000 })
      },
      { labels: LABELS, title, type: 'lowImpact' },
    )

    // Opened afresh, as a page that was low impact all along: the form is
    // built with the field hidden. A save of something else keeps the links.
    await page.reload()
    await page.getByRole('tab', { name: 'Hero' }).click()
    await expect(page.locator('#field-hero__type')).toContainText('Low Impact')
    await expect(field).toHaveCount(0)
    const renamed = `${title} again`
    await editAndSave(() => page.locator('#field-title').fill(renamed), {
      labels: LABELS,
      title: renamed,
      type: 'lowImpact',
    })
    // The site draws none of them, once it has drawn the page again.
    const site = await context.newPage()
    await expect(async () => {
      await site.goto(path)
      for (const label of LABELS) {
        await expect(site.getByRole('link', { name: label })).toHaveCount(0, {
          timeout: 2_000,
        })
      }
    }).toPass({ timeout: 60_000 })
    await site.close()

    // Back to a hero that draws them: both are offered again.
    await editAndSave(
      async () => {
        await pick('High Impact')
        await expect(field).toBeVisible({ timeout: 30_000 })
        await expect(page.locator('#hero-links-row-0')).toBeVisible()
        await expect(page.locator('#hero-links-row-1')).toBeVisible()
      },
      { labels: LABELS, title: renamed, type: 'highImpact' },
    )
    const again = await context.newPage()
    await expect(async () => {
      await again.goto(path)
      for (const label of LABELS) {
        await expect(again.getByRole('link', { name: label })).toBeVisible({
          timeout: 2_000,
        })
      }
    }).toPass({ timeout: 60_000 })
    await again.close()
  })
})
