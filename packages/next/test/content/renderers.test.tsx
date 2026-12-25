import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { Payload } from 'payload'

import { RenderBlocks } from '../../src/content/blocks/render-blocks'
import { RenderHero } from '../../src/content/heros/render-hero'
import { resolveListingView } from '../../src/content/listing/view'
import { defineRenderers, NO_RENDERERS } from '../../src/content/renderers'
import { RichText } from '../../src/content/rich-text'

const payload = {} as Payload

const draw = (blocks: Record<string, unknown>[], registry = NO_RENDERERS) =>
  renderToStaticMarkup(
    <RenderBlocks
      blocks={blocks as never}
      locale="en"
      payload={payload}
      registry={registry}
    />,
  )

describe('the section registry', () => {
  it('draws a block a site named, with the rhythm it asked for', () => {
    const Verse = ({ line }: { line: string }) => (
      <p data-block="verse">{line}</p>
    )
    const registry = defineRenderers({
      blocks: {
        verse: {
          component: Verse as never,
          narrow: 'max-w-verse',
          space: 'loose',
        },
      },
    })
    const html = draw(
      [
        { blockType: 'verse', line: 'Begin where you are.' },
        { blockType: 'verse', line: 'Stop not.' },
      ],
      registry,
    )
    expect(html).toContain('<p data-block="verse">Begin where you are.</p>')
    expect(html).toContain('max-w-verse')
  })

  it('hands Payload to a block that asks for it, and to no other', () => {
    const Reads = (props: { payload?: Payload }) => (
      <p>{props.payload === payload ? 'reads' : 'is handed none'}</p>
    )
    const registry = defineRenderers({
      blocks: {
        asks: { component: Reads as never, payload: true },
        plain: Reads as never,
      },
    })
    const html = draw([{ blockType: 'asks' }, { blockType: 'plain' }], registry)
    expect(html.match(/<p>[^<]*/g)).toEqual(['<p>reads', '<p>is handed none'])
  })

  it('lets a named renderer replace one this module ships, the block staying as it is', () => {
    const Card = ({ blockType }: { blockType: string }) => (
      <aside data-block="swapped">{blockType}</aside>
    )
    const registry = defineRenderers({ blocks: { cta: Card as never } })
    expect(draw([{ blockType: 'cta', links: [] }], registry)).toContain(
      '<aside data-block="swapped">cta</aside>',
    )
  })

  it('draws the same slug inside rich text, where a footer or a post embeds it', () => {
    const Place = ({ town }: { town: string }) => (
      <address data-block="place">{town}</address>
    )
    const registry = defineRenderers({ blocks: { place: Place as never } })
    const html = renderToStaticMarkup(
      <RichText
        data={
          {
            root: {
              children: [
                {
                  fields: { blockType: 'place', id: 'a1', town: 'Springfield' },
                  format: '',
                  type: 'block',
                  version: 2,
                },
              ],
              direction: 'ltr',
              format: '',
              indent: 0,
              type: 'root',
              version: 1,
            },
          } as never
        }
        registry={registry}
      />,
    )
    expect(html).toContain('<address data-block="place">Springfield</address>')
  })

  it('sets `lang` on a run of rich text marked with its language', () => {
    const html = renderToStaticMarkup(
      <RichText
        data={
          {
            root: {
              children: [
                {
                  children: [
                    {
                      format: 0,
                      text: 'The motto is ',
                      type: 'text',
                      version: 1,
                    },
                    {
                      $: { lang: 'hi' },
                      format: 1,
                      text: 'मिलकर काम करें',
                      type: 'text',
                      version: 1,
                    },
                  ],
                  direction: 'ltr',
                  format: '',
                  indent: 0,
                  type: 'paragraph',
                  version: 1,
                },
              ],
              direction: 'ltr',
              format: '',
              indent: 0,
              type: 'root',
              version: 1,
            },
          } as never
        }
      />,
    )
    expect(html).toContain(
      '<span dir="auto" lang="hi"><strong>मिलकर काम करें</strong></span>',
    )
    expect(html).toContain('The motto is ')
  })

  it('draws nothing for a block nobody renders, and says so once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(draw([{ blockType: 'orphan' }, { blockType: 'orphan' }])).toBe('')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toContain('no look for block "orphan"')
    warn.mockRestore()
  })

  it('draws a hero by the renderer named for its type, else this module’s own', () => {
    const Splash = ({ type }: { type: string }) => (
      <header data-hero="splash">{type}</header>
    )
    const registry = defineRenderers({ heros: { highImpact: Splash as never } })
    const hero = (type: string) =>
      ({ type }) as unknown as React.ComponentProps<typeof RenderHero>
    expect(
      renderToStaticMarkup(
        <RenderHero {...hero('highImpact')} registry={registry} />,
      ),
    ).toContain('<header data-hero="splash">highImpact</header>')
    expect(
      renderToStaticMarkup(
        <RenderHero {...hero('highImpact')} registry={NO_RENDERERS} />,
      ),
    ).not.toContain('data-hero="splash"')
    expect(
      renderToStaticMarkup(
        <RenderHero {...hero('none')} registry={registry} />,
      ),
    ).toBe('')
  })

  it('resolves a listing renderer by view and variant, falling back in order', () => {
    const Named = () => null
    const Default = () => null
    const Upstream = () => null
    const Own = () => null
    const registry = defineRenderers({
      listingViews: { cards: { default: Default, feature: Named } },
    })
    const defaults = { cards: Own, 'cards:feature': Upstream }
    expect(resolveListingView(registry, defaults, 'cards', 'feature')).toBe(
      Named,
    )
    expect(resolveListingView(registry, defaults, 'cards', 'unknown')).toBe(
      Default,
    )
    expect(resolveListingView(NO_RENDERERS, defaults, 'cards', 'feature')).toBe(
      Upstream,
    )
    expect(resolveListingView(NO_RENDERERS, defaults, 'cards', 'unknown')).toBe(
      Own,
    )
    expect(
      resolveListingView(NO_RENDERERS, defaults, 'list', null),
    ).toBeUndefined()
  })
})
