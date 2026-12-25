import { describe, expect, it } from 'vitest'

import { getContentRegistry } from '@pravahaone/payload-content/registries'

import configPromise from '@/payload.config'

/**
 * Held for this site's whole config: a block is
 * defined once and offered in named sets, and a field names a set. The app
 * registers its own block after the content module has built the footer,
 * which is the case the registry exists for.
 */
describe('blocks, by the sets they are offered in', () => {
  it('offers each set what its modules registered, a later plugin’s included', async () => {
    const { blocks } = getContentRegistry(await configPromise)
    expect(Object.fromEntries(blocks.sets)).toEqual({
      footer: ['address'],
      // The location module's header block and the newsletter's signup form
      // join the page set.
      page: [
        'cta',
        'content',
        'mediaBlock',
        'quote',
        'personFacts',
        'gallery',
        'videoEmbed',
        'documents',
        'formBlock',
        'listing',
        'locationHeader',
        'newsletterSignup',
      ],
      // The promo card, and the listing as a query widget.
      panel: ['navPromo', 'listing'],
      post: [
        'cta',
        'banner',
        'code',
        'mediaBlock',
        'quote',
        'gallery',
        'videoEmbed',
        'documents',
      ],
    })
    expect(blocks.owners.get('address')).toBe('web')
    expect(blocks.owners.get('cta')).toBe('content')
    expect(blocks.owners.get('locationHeader')).toBe('location')
    expect(blocks.owners.get('newsletterSignup')).toBe('subscription')
  })

  it('defines every offered block once, and offers every defined block somewhere', async () => {
    const config = await configPromise
    const { blocks } = getContentRegistry(config)
    const defined = (config.blocks ?? []).map(({ slug }) => slug)
    const offered = [...new Set([...blocks.sets.values()].flat())]
    expect(new Set(defined).size).toBe(defined.length)
    expect([...defined].sort()).toEqual([...offered].sort())
  })

  it('reaches the editor Payload built for the footer, though the app registered after it was written', async () => {
    const config = await configPromise
    const footer = config.globals.find(({ slug }) => slug === 'footer')
    type Walked = {
      editor?: {
        editorConfig?: {
          resolvedFeatureMap?: Map<
            string,
            { sanitizedServerFeatureProps?: { blocks?: unknown[] } }
          >
        }
      }
      fields?: Walked[]
      tabs?: { fields: Walked[] }[]
      type?: string
    }
    const richTexts = (fields: Walked[]): Walked[] =>
      fields.flatMap((field) =>
        field.type === 'richText'
          ? [field]
          : [
              ...richTexts(field.fields ?? []),
              ...(field.tabs ?? []).flatMap((tab) => richTexts(tab.fields)),
            ],
      )
    const [column] = richTexts((footer?.fields ?? []) as Walked[])
    expect(
      column?.editor?.editorConfig?.resolvedFeatureMap?.get('blocks')
        ?.sanitizedServerFeatureProps?.blocks,
    ).toEqual(['address'])
  })

  it('reads every set that has a block in it', async () => {
    const { blocks } = getContentRegistry(await configPromise)
    expect(
      [...blocks.sets.keys()].filter((set) => !blocks.read.has(set)),
    ).toEqual([])
  })
})
