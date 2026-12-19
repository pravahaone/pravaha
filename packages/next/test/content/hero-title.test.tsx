import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { Page } from '@pravahaone/payload-content/types'

import { RenderHero } from '../../src/content/heros/render-hero'

/**
 * A page's main heading in the module's own heroes: the first-level heading
 * an editor wrote in the hero's text, else the page's title.
 */

const TYPES = ['highImpact', 'mediumImpact', 'lowImpact'] as const

const node = (type: string, text: string, tag?: string) => ({
  children: text ? [{ format: 0, text, type: 'text', version: 1 }] : [],
  direction: null,
  format: '',
  indent: 0,
  type,
  version: 1,
  ...(tag ? { tag } : {}),
})
const richText = (...children: object[]) => ({
  root: {
    children,
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})
const TEXT = node('paragraph', 'How we began')

/** Returns the markup of a hero of `type`, on `page` where there is one. */
const draw = (
  type: (typeof TYPES)[number],
  page?: { title?: string },
  ...children: object[]
) =>
  renderToStaticMarkup(
    <RenderHero
      {...({
        richText: children.length > 0 ? richText(...children) : undefined,
        type,
      } as unknown as Page['hero'])}
      page={page as Page | undefined}
    />,
  )
/** Returns the text of each `<h1>` in `html`. */
const mainHeadings = (html: string) =>
  [...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map(([, text]) => text)

const page = { title: 'Our story' }

describe.each(TYPES)('the %s hero', (type) => {
  it('shows the page’s title above a text with no first-level heading', () => {
    const html = draw(type, page, node('heading', 'Since 1962', 'h2'), TEXT)
    expect(mainHeadings(html)).toEqual(['Our story'])
    expect(html).toMatch(/<h2[^>]*>Since 1962<\/h2>/)
    expect(html.indexOf('Our story')).toBeLessThan(html.indexOf('Since 1962'))
  })

  it('shows the title where it has no text at all', () => {
    expect(mainHeadings(draw(type, page))).toEqual(['Our story'])
  })

  it('shows the text’s own first-level heading in place of the title', () => {
    const html = draw(type, page, node('heading', 'Sixty years on', 'h1'), TEXT)
    expect(mainHeadings(html)).toEqual(['Sixty years on'])
    expect(html).not.toContain('Our story')
  })

  it('shows the title where the first-level heading holds no words', () => {
    expect(draw(type, page, node('heading', '', 'h1'), TEXT)).toContain(
      'Our story',
    )
  })

  it('shows no title without a page, or on a draft that has none', () => {
    for (const html of [draw(type, undefined, TEXT), draw(type, {}, TEXT)]) {
      expect(html).not.toContain('<h1')
      expect(html).toContain('How we began')
    }
  })
})
