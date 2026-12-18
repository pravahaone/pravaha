import { beforeAll, describe, expect, it } from 'vitest'

import type { Media } from '@/payload-types'
import { getPayload } from 'payload'

import { NAV_ICON_VALUES } from '@pravahaone/payload-content/lib'

import configPromise from '@/payload.config'
import { buildLegalDocuments } from '@/seed/legal/build-legal-documents'
import { createMarkdownReader } from '@/seed/markdown'
import { buildSeedFooter, buildSeedHeader } from '@/seed/navigation'
import { buildPage, PAGE_SPECS } from '@/seed/site-pages'

/**
 * The seed's content builders are pure functions, so they are the part of
 * the seed checked without a database, but for the legal documents, which
 * are drafted from the configuration as a running site reads it. A seed
 * that fails half-populates the site, which looks broken in an ambiguous
 * way until it is reset and run again.
 */

const media = (id: string) => ({ id }) as Media

// Payload's converter, with the site's editor; no database.
const markdown = createMarkdownReader(await configPromise)

const pageMap = () =>
  new Map(
    PAGE_SPECS.map((spec, index) => [spec.slug, { id: String(index + 100) }]),
  )

describe('PAGE_SPECS', () => {
  it('⚠️ NAMES ONLY ICONS THAT EXIST IN THE CURATED SET', () => {
    // `PageSpec.icon` is typed, so a typo fails to compile; this also catches
    // a name taken out of the curated set while a stale build still uses it.
    const known: readonly string[] = NAV_ICON_VALUES

    const unknown = PAGE_SPECS.map((spec) => spec.icon).filter(
      (icon) => !known.includes(icon),
    )

    expect(unknown).toEqual([])
  })

  it('has unique slugs', () => {
    const slugs = PAGE_SPECS.map((spec) => spec.slug)

    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('uses url-safe slugs', () => {
    for (const spec of PAGE_SPECS) {
      expect(spec.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })

  it('keeps blurbs short enough for a panel row', () => {
    // A description that wraps to three lines breaks the panel grid, a visual
    // failure nothing else catches.
    for (const spec of PAGE_SPECS) {
      expect(spec.blurb.length).toBeLessThanOrEqual(60)
    }
  })

  it('⚠️ NEVER LABELS A COLUMN THE SAME AS ITS ONLY ROW', () => {
    // A column heading says something its contents do not: a column of one
    // row under its own title is valid data and plainly wrong on screen.
    const byGroup = new Map<string, string[]>()

    for (const spec of PAGE_SPECS) {
      const key = `${spec.section}/${spec.group}`
      byGroup.set(key, [...(byGroup.get(key) ?? []), spec.title])
    }

    for (const [key, titles] of byGroup) {
      const group = key.split('/')[1]!

      expect(
        titles.length === 1 && titles[0] === group,
        `Column "${group}" holds only "${titles[0]}": the heading adds nothing.`,
      ).toBe(false)
    }
  })

  it('fills every section the navigation asks for', () => {
    // `buildSeedHeader` slices these; an empty section would silently produce an
    // empty column rather than an error.
    for (const section of ['about', 'get-involved', 'programs', 'visit']) {
      expect(
        PAGE_SPECS.filter((spec) => spec.section === section).length,
      ).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('buildPage', () => {
  it('produces a published page with a title, slug and layout', () => {
    const page = buildPage(PAGE_SPECS[0]!, 0, media('1'), markdown)

    expect(page._status).toBe('published')
    expect(page.slug).toBe(PAGE_SPECS[0]!.slug)
    expect(page.title).toBe(PAGE_SPECS[0]!.title)
    expect(page.layout?.length).toBeGreaterThan(0)
  })

  it('⚠️ ROTATES THROUGH ALL THREE HERO TYPES across the page set', () => {
    // With one hero type everywhere, the other two would go unexercised until
    // someone picks them in production.
    const types = new Set(
      PAGE_SPECS.map(
        (spec, index) =>
          buildPage(spec, index, media('1'), markdown).hero?.type,
      ),
    )

    expect(types).toEqual(new Set(['lowImpact', 'mediumImpact', 'none']))
  })

  it('is deterministic, so a visual diff between two seeds means something', () => {
    const first = buildPage(PAGE_SPECS[1]!, 1, media('7'), markdown)
    const second = buildPage(PAGE_SPECS[1]!, 1, media('7'), markdown)

    expect(first).toEqual(second)
  })

  it('heads a hero with the title as its h1, and leaves it out of the body', () => {
    // A page with no hero is headed by its title, which the page view draws;
    // in the body as well, the title would show twice.
    for (const [index, spec] of PAGE_SPECS.entries()) {
      const page = buildPage(spec, index, media('1'), markdown)
      const serialized = JSON.stringify(page.layout)

      expect(serialized.split(`"text":"${spec.title}"`).length - 1).toBe(0)

      if (page.hero?.type !== 'none') {
        const first = page.hero?.richText?.root.children[0] as
          | { children?: { text?: string }[]; tag?: string; type?: string }
          | undefined

        expect(first?.type).toBe('heading')
        expect(first?.tag).toBe('h1')
        expect(first?.children?.[0]?.text).toBe(spec.title)
      }
    }
  })

  it('gives every page SEO metadata', () => {
    for (const [index, spec] of PAGE_SPECS.entries()) {
      const page = buildPage(spec, index, media('3'), markdown)

      expect(page.meta?.title).toBe(spec.title)
      expect(page.meta?.description?.length).toBeGreaterThan(20)
      // Google truncates around 160; 155 is the cap in buildPage.
      expect(page.meta?.description?.length).toBeLessThanOrEqual(155)
    }
  })
})

describe('buildSeedHeader: the branch coverage that makes it a fixture', () => {
  const header = () => buildSeedHeader(pageMap(), media('9'), markdown)

  it('produces five top-level items', () => {
    expect(header().navItems).toHaveLength(5)
  })

  it('⚠️ INCLUDES A PANEL WITH NO TOP-LEVEL LINK', () => {
    // The case the `label`-off-`link` schema change exists for. If this ever
    // gains a link, the seeded site stops covering it.
    const about = header().navItems?.find((item) => item.label === 'About')

    expect(about).toBeDefined()
    expect(about?.link?.reference ?? about?.link?.url).toBeUndefined()
    expect(about?.panel?.groups?.length).toBeGreaterThan(0)
  })

  it('⚠️ INCLUDES AN ITEM WITH BOTH A LINK AND A PANEL', () => {
    // Two tab stops: the link, then the chevron.
    const visit = header().navItems?.find((item) => item.label === 'Visit')

    expect(visit?.link?.reference).toBeDefined()
    expect(visit?.panel?.groups?.length).toBeGreaterThan(0)
  })

  it('⚠️ INCLUDES A PLAIN LINK WITH NO PANEL', () => {
    // No chevron should render for this one.
    const news = header().navItems?.find((item) => item.label === 'News')

    expect(news?.link?.url).toBe('/posts')
    expect(news?.panel?.groups ?? []).toHaveLength(0)
  })

  it('⚠️ INCLUDES A FOUR-COLUMN PANEL, the widest layout', () => {
    const programs = header().navItems?.find(
      (item) => item.label === 'Programs',
    )

    expect(programs?.panel?.groups).toHaveLength(4)

    // And each column holds more than one row, not four columns of one item.
    for (const group of programs?.panel?.groups ?? []) {
      expect((group.items ?? []).length).toBeGreaterThan(1)
    }
  })

  it('never repeats a column label within a panel', () => {
    for (const item of header().navItems ?? []) {
      const labels = (item.panel?.groups ?? []).map((group) => group.label)

      expect(new Set(labels).size).toBe(labels.length)
    }
  })

  it('respects the 4-column and 8-row schema caps', () => {
    // `maxRows` is editorial guidance in the admin; the seed has to honor it or
    // the seeded document cannot be re-saved through the UI without an error.
    for (const item of header().navItems ?? []) {
      expect((item.panel?.groups ?? []).length).toBeLessThanOrEqual(4)

      for (const group of item.panel?.groups ?? []) {
        expect((group.items ?? []).length).toBeLessThanOrEqual(8)
      }
    }

    expect((header().navItems ?? []).length).toBeLessThanOrEqual(6)
  })

  it('includes a promo card and a panel with none', () => {
    const items = header().navItems ?? []

    expect(items.some((item) => (item.panel?.widget?.length ?? 0) > 0)).toBe(
      true,
    )
    expect(
      items.some(
        (item) =>
          (item.panel?.groups?.length ?? 0) > 0 &&
          (item.panel?.widget?.length ?? 0) === 0,
      ),
    ).toBe(true)
  })

  it('gives every panel row a label, an icon and a destination', () => {
    for (const item of header().navItems ?? []) {
      for (const group of item.panel?.groups ?? []) {
        for (const row of group.items ?? []) {
          expect(row.link.label).toBeTruthy()
          expect(NAV_ICON_VALUES as readonly string[]).toContain(row.icon)
          expect(row.link.reference ?? row.link.url).toBeTruthy()
          expect(row.description).toBeTruthy()
        }
      }
    }
  })

  it('seeds two CTAs with exactly ONE filled', () => {
    // `maxRows: 2` caps the count but cannot stop both being filled, and two
    // filled buttons compete for the same click; the seed is the worked
    // example.
    const ctas = header().ctas ?? []

    expect(ctas).toHaveLength(2)
    expect(ctas.filter((cta) => cta.appearance !== 'outline')).toHaveLength(1)

    for (const cta of ctas) {
      expect(cta.link?.label).toBeTruthy()
      expect(cta.link?.reference ?? cta.link?.url).toBeTruthy()
    }
  })

  it('⚠️ SEEDS TWO NOTICES SO THE STACK IS EXERCISED, one of each tone', () => {
    // With a single notice, the ordering, the independent dismissal and the tone
    // difference would all be untested on the demo site, and each has its own
    // failure mode.
    const notices = header().notifications ?? []

    expect(notices).toHaveLength(2)
    expect(notices.map((notice) => notice.tone).sort()).toEqual([
      'info',
      'urgent',
    ])

    // One is not dismissible: the only row that renders on first paint with
    // nothing stored to consult, so the one proof of the no-flash path.
    expect(
      notices.filter((notice) => notice.dismissible === false),
    ).toHaveLength(1)
  })

  it('⚠️ PUTS A REAL LINK NODE INSIDE A NOTICE MESSAGE', () => {
    // A notice is rich text so it can carry a link. A wrong node shape renders
    // the text with no anchor and no error, so this asserts the shape
    // `LinkFeature` reads: `fields.linkType`, not a bare url.
    const serialized = JSON.stringify(header().notifications)

    expect(serialized).toContain('"type":"link"')
    expect(serialized).toContain('"linkType":"custom"')
  })

  it('⚠️ THROWS RATHER THAN SILENTLY SHORTENING THE MENU', () => {
    // A seed that half works is worse than one that stops and says why. This is
    // what stops a renamed page becoming a 404 in the nav.
    const incomplete = pageMap()
    incomplete.delete('our-story')

    expect(() => buildSeedHeader(incomplete, media('9'), markdown)).toThrow(
      /our-story/,
    )
  })

  it('seeds no lorem ipsum', () => {
    // The whole point of this content is that it has realistic length and reads
    // as English: lorem cannot tell you whether a description wraps badly.
    expect(JSON.stringify(header()).toLowerCase()).not.toContain('lorem')
  })

  it('links every panel row at a page that the seed actually creates', () => {
    const ids = new Set([...pageMap().values()].map((page) => page.id))

    for (const item of header().navItems ?? []) {
      for (const group of item.panel?.groups ?? []) {
        for (const row of group.items ?? []) {
          if (row.link.type !== 'reference') continue

          expect(ids).toContain(row.link.reference?.value)
        }
      }
    }
  })
})

describe('buildSeedFooter', () => {
  const footer = () => buildSeedFooter(pageMap(), 'Demo Site', markdown)

  it('keeps legal instruments OUT of a navigation column', () => {
    // A "Legal" column beside "Visit" reads as content; boilerplate belongs in
    // the utility row at the very bottom.
    const labels = footer().navigationGroups?.map((group) => group.label)

    expect(labels).not.toContain('Legal')
  })

  it('⚠️ SEEDS NO LEGAL LINKS AT ALL: the footer renders them from the collection', () => {
    /*
      The footer renders legal links from the `legal-documents` collection,
      beside `utilityLinks`, so the seed contributes no legal instrument: one
      seeded here would render twice.
    */
    const urls = footer().utilityLinks?.map((entry) => entry.link.url) ?? []

    expect(
      urls.filter((url) => url?.startsWith('/legal/')),
      'a seeded /legal/ link would render TWICE: once here, once from the collection',
    ).toHaveLength(0)

    expect(urls.sort()).toEqual(['/accessibility', '/contact'])
  })

  it('has no external placeholder domains', () => {
    for (const entry of footer().utilityLinks ?? []) {
      expect(entry.link.url?.startsWith('http')).toBe(false)
    }
  })

  it('links footer navigation at real created pages', () => {
    const ids = new Set([...pageMap().values()].map((page) => page.id))
    let references = 0

    for (const group of footer().navigationGroups ?? []) {
      for (const entry of group.navigationLinks ?? []) {
        expect(entry.link.label).toBeTruthy()

        if (entry.link.type !== 'reference') continue

        references++
        expect(ids).toContain(entry.link.reference?.value)
      }
    }

    // Mostly real internal links, not a token few.
    expect(references).toBeGreaterThanOrEqual(10)
  })

  it('keeps the social row populated, including a network with no brand icon', () => {
    // LinkedIn has no brand mark (`SOCIAL_ICONS` in the content module's
    // link), so it falls back to the generic icon; seeding it puts that path
    // on the demo site.
    const networks = footer().socialLinks?.map((entry) => entry.link.network)

    expect(networks).toContain('linkedin')

    for (const entry of footer().socialLinks ?? []) {
      expect(entry.link.network).toBeTruthy()
      expect(entry.link.url).toBeTruthy()
    }
  })

  it('seeds no lorem ipsum', () => {
    expect(JSON.stringify(footer()).toLowerCase()).not.toContain('lorem')
  })
})

/** Every text, link and stated-value node under a Lexical value, in document order; a stated value's `text` is what it states. */
const getNodes = (
  node: unknown,
): { name?: string; text?: string; type?: string; url?: string }[] => {
  if (!node || typeof node !== 'object') return []
  const { children, fields, root } = node as {
    children?: unknown[]
    fields?: { name?: string; url?: string; value?: string }
    root?: unknown
  }
  const self = node as { text?: string; type?: string }
  return [
    ...(self.type
      ? [
          {
            name: fields?.name,
            text: self.type === 'inlineBlock' ? fields?.value : self.text,
            type: self.type,
            url: fields?.url,
          },
        ]
      : []),
    ...getNodes(root),
    ...(children ?? []).flatMap(getNodes),
  ]
}

describe('buildLegalDocuments', () => {
  const site = {
    name: 'Example Organization',
    shortName: 'the Organization',
  }
  let documents: Awaited<ReturnType<typeof buildLegalDocuments>>
  const privacy = () =>
    getNodes(documents.find(({ data }) => data.type === 'privacy')!.data.body)

  beforeAll(async () => {
    documents = await buildLegalDocuments(
      await getPayload({ config: configPromise }),
      site,
    )
  })

  it('seeds each starting text in Spanish too', () => {
    for (const { data, translations } of documents) {
      expect(
        translations.map(({ locale }) => locale),
        data.slug,
      ).toContain('es')
    }
  })

  it('seeds a draft of each starting text, each opening with a placeholder', () => {
    expect(documents.map(({ data }) => [data.slug, data.type]).sort()).toEqual([
      ['cookies', 'cookies'],
      ['liability-waiver', 'other'],
      ['privacy', 'privacy'],
      ['terms', 'terms'],
    ])
    for (const { data } of documents) {
      expect(data._status, data.slug).toBe('draft')
      expect(
        getNodes(data.body)[1]?.type,
        `${data.slug} opens with its placeholder`,
      ).toBe('block')
    }
  })

  it('seeds the privacy policy from its starting text, with the site’s name and the configured contact address in place', () => {
    const text = privacy()
      .map((node) => node.text ?? '')
      .join('')
    expect(text).toContain('Example Organization ("the Organization", "we")')
    expect(text).toContain('hello@example.com')
    // What the seed cannot know stays for the organization to fill.
    expect(text).toContain('[postal address]')
    expect(privacy().filter((node) => node.type === 'heading').length).toBe(10)
    // Stripe's lines, its policy's link among them, are there only where the
    // site takes cards.
    expect(privacy().find((node) => node.type === 'link')?.url).toBe(
      process.env.STRIPE_SECRET_KEY ? 'https://stripe.com/privacy' : undefined,
    )
  })

  it('states the numbers a setting decides, filled from the configuration', () => {
    const stated = new Map(
      privacy()
        .filter((node) => node.type === 'inlineBlock' && node.name)
        .map((node) => [node.name, node.text]),
    )
    expect(stated.get('accountRecoveryDays')).toMatch(/^\d+$/)
    expect(stated.get('minimumAge')).toBe('16')
    // The bank feed's lines are there only where a feed is configured.
    expect(stated.has('bankFeedReadMinutes')).toBe(
      stated.has('unfoundZelleBusinessDays'),
    )
  })

  it('⚠️ LEAVES NO MARKDOWN UNREAD IN ANY SEEDED DOCUMENT', () => {
    // A heading, a list, a stated value, a feature tag or a placeholder
    // the converter missed would show as raw marks.
    for (const { data, translations } of documents) {
      for (const [locale, body] of [
        ['en', data.body],
        ...translations.map(({ body, locale }) => [locale, body] as const),
      ] as const) {
        const texts = getNodes(body).map((node) => node.text ?? '')
        expect(
          texts.filter((text) =>
            /^(#|- |\* )|\*\*|<legal(Value|Feature|Placeholder)/.test(text),
          ),
          `${data.slug} (${locale})`,
        ).toEqual([])
      }
    }
  })
})
