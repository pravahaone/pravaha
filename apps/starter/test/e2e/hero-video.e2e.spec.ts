import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Hero video gating: the video is fetched only where it can play. Each case
 * asserts whether the file was requested, which the page's look cannot show:
 * `display: none` does not stop a download and `preload="metadata"` still
 * makes a request. The page is the spec's own, a high-impact hero over a
 * one-second clip committed beside the fixtures.
 */

const fixtures = new Fixtures()
const here = dirname(fileURLToPath(import.meta.url))
let slug = ''

test.beforeAll(async () => {
  const payload = await getPayloadClient()
  const clip = readFileSync(resolve(here, 'fixtures/hero.mp4'))
  const video = await payload.create({
    collection: 'media',
    data: { alt: 'A still blue field' },
    file: {
      data: clip,
      mimetype: 'video/mp4',
      name: `${uniqueSlug('hero')}.mp4`,
      size: clip.byteLength,
    },
    overrideAccess: true,
  })
  fixtures.track('media', video.id)
  slug = uniqueSlug('video-hero')
  const page = await payload.create({
    collection: 'pages',
    data: {
      _status: 'published',
      hero: { media: video.id, type: 'highImpact' },
      layout: [{ blockType: 'content', columns: [] }],
      slug,
      title: `Video hero ${slug}`,
    } as never,
    draft: false,
    overrideAccess: true,
  })
  fixtures.track('pages', page.id)
})

test.afterAll(async () => {
  await fixtures.cleanup()
})

test.describe('hero video gating', () => {
  /**
   * Load the page and report every request for a video file, matched by
   * extension: the source carries an `?updatedAt` cache tag, so comparing a
   * file name would see nothing and pass.
   */
  const videoRequests = async (
    page: import('@playwright/test').Page,
    path: string,
  ) => {
    const seen: string[] = []

    page.on('request', (request) => {
      if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(request.url())) {
        seen.push(request.url())
      }
    })

    await page.goto(path)
    // `networkidle`, not `load`: an effect starts playback, so the request,
    // if any, comes after load. On a busy machine it can come after the
    // network has gone quiet too, so the list goes on filling, and a case
    // that expects a request waits for it.
    await page.waitForLoadState('networkidle')

    return seen
  }

  test('desktop width DOES fetch the video', async ({ page }) => {
    // The positive control: the other cases assert an absence, which a wrong
    // slug or a hero without video would satisfy.
    await page.setViewportSize({ height: 900, width: 1280 })

    const seen = await videoRequests(page, `/en/${slug}`)
    await expect.poll(() => seen).not.toHaveLength(0)
  })

  test('⚠️ phone width does NOT fetch the video', async ({ page }) => {
    // Below the 48rem breakpoint the `<source>` must not render at all.
    await page.setViewportSize({ height: 800, width: 390 })

    expect(await videoRequests(page, `/en/${slug}`)).toHaveLength(0)
  })

  test('⚠️ reduced motion does NOT fetch the video, even on desktop', async ({
    page,
  }) => {
    // Never fetched, not fetched and paused.
    await page.setViewportSize({ height: 900, width: 1280 })
    await page.emulateMedia({ reducedMotion: 'reduce' })

    expect(await videoRequests(page, `/en/${slug}`)).toHaveLength(0)
  })

  test('⚠️ saveData does NOT fetch the video', async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1280 })

    // `navigator.connection` is read-only, so it is redefined before any
    // page script runs.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        value: { saveData: true },
      })
    })

    expect(await videoRequests(page, `/en/${slug}`)).toHaveLength(0)
  })

  test('a browser with NO navigator.connection still fetches the video', async ({
    page,
  }) => {
    // `navigator.connection` is Chromium-only: its absence is no signal, not
    // a wish to save data, or Safari and Firefox would never play the video.
    await page.setViewportSize({ height: 900, width: 1280 })

    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        value: undefined,
      })
    })

    const seen = await videoRequests(page, `/en/${slug}`)
    await expect.poll(() => seen).not.toHaveLength(0)
  })

  test('the pause control appears only when the video can play', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1280 })
    await page.goto(`/en/${slug}`)
    await expect(
      page.getByRole('button', { name: /background video/i }),
    ).toHaveCount(1)

    // At phone width the control is absent, not hidden: nothing plays, so
    // there is nothing to pause.
    await page.setViewportSize({ height: 800, width: 390 })
    await page.goto(`/en/${slug}`)
    await expect(
      page.getByRole('button', { name: /background video/i }),
    ).toHaveCount(0)
  })
})
