import { expect, test, type Page } from './fixtures/test'

/**
 * Rich text takes its colors from the palette: a paragraph in a `prose`
 * column has the color of the `--foreground` token, in light and in dark,
 * whichever palette the page wears. The two shipped palettes are both in
 * the stylesheet, so the page switches between them by `data-palette`.
 */

const PALETTES = ['graphite-cobalt', 'ivory-crimson'] as const
const SCHEMES = ['light', 'dark'] as const

/**
 * Wears a palette and a scheme, and returns a paragraph's color and the
 * `--foreground` token's, as computed. It is one call into the page: the
 * theme provider writes `data-theme` when the page hydrates, and a write
 * that fell between two calls would put back the scheme the spec replaced.
 */
const colors = (page: Page, palette: string, scheme: string) =>
  page.evaluate(
    ([name, theme]) => {
      document.documentElement.dataset.palette = name
      document.documentElement.dataset.theme = theme
      const paragraph = document.querySelector('.payload-richtext.prose p')
      if (!paragraph) return null
      const probe = document.createElement('span')
      probe.style.color = 'var(--foreground)'
      paragraph.append(probe)
      const result = {
        paragraph: getComputedStyle(paragraph).color,
        token: getComputedStyle(probe).color,
      }
      probe.remove()
      return result
    },
    [palette, scheme] as const,
  )

test('a paragraph of rich text has the palette’s text color in light and in dark', async ({
  page,
}) => {
  // A seeded post: its body is a `prose` column of paragraphs.
  await page.goto('/en/articles/digital-horizons')
  await expect(page.locator('.payload-richtext.prose p').first()).toBeVisible()

  const seen = new Set<string>()
  for (const palette of PALETTES) {
    for (const scheme of SCHEMES) {
      const found = await colors(page, palette, scheme)
      expect(found, `${palette}, ${scheme}`).not.toBeNull()
      expect(found!.paragraph, `${palette}, ${scheme}`).toBe(found!.token)
      seen.add(found!.token)
    }
  }
  // The four cases are four different colors, so none passes by accident.
  expect(seen.size).toBe(4)
})

test('rich text over a photograph keeps the over-a-photograph color', async ({
  page,
}) => {
  // The seeded home page's hero sets `prose-on-media-light` on its text.
  await page.goto('/en')
  const found = await page.evaluate(() => {
    const paragraph = document.querySelector('.prose-on-media-light p')
    if (!paragraph) return null
    const probe = document.createElement('span')
    probe.style.color = 'var(--on-media-light)'
    paragraph.append(probe)
    const result = {
      paragraph: getComputedStyle(paragraph).color,
      token: getComputedStyle(probe).color,
    }
    probe.remove()
    return result
  })
  expect(found).not.toBeNull()
  expect(found!.paragraph).toBe(found!.token)
})
