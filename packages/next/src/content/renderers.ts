import type { ComponentProps, ComponentType } from 'react'

import type { BylineLink } from '@pravahaone/payload-content/lib'
import type {
  LegalDocument,
  Page,
  Post,
} from '@pravahaone/payload-content/types'
import type { Section } from '@pravahaone/ui/components/layout/section'

import type { ListingViewComponent } from './listing/view'

/** How a block is drawn: `never` lets a component declare its own props. */
export type BlockRenderer = ComponentType<never>

/**
 * A renderer with its `Section` spacing and width, and whether it is handed
 * `payload`; rich text ignores all three.
 */
type BlockRendering = {
  component: BlockRenderer
  narrow?: string
  /** For a server component only: a client component cannot receive it. */
  payload?: true
  space?: ComponentProps<typeof Section>['space']
}

/** How a hero is drawn: a component of its fields and its `page`, if given. */
export type HeroRenderer = ComponentType<Page['hero'] & { page?: Page }>

/** A post's hero: drawn from the `post`, `byline`, `locale` and `country`. */
type PostHeroRenderer = ComponentType<{
  byline?: readonly BylineLink[]
  country?: string
  locale: string
  post: Post
}>

/** What stands beside a legal document's text, drawn from the `document`. */
type LegalAsideRenderer = ComponentType<{
  /** The document, each heading of its `body` with its `anchor`. */
  document: LegalDocument
  locale: string
}>

/**
 * The renderers a site names: a renderer named for a key the module draws
 * replaces the module's own, and the content model stays as it is. What is
 * not named draws with the module's renderer.
 */
export type RendererDefinitions = {
  /** By block slug, in a page's layout and inside rich text alike. */
  blocks?: Record<string, BlockRenderer | BlockRendering>
  /** By the hero field's `type`. */
  heros?: Record<string, HeroRenderer>
  /** Beside a legal document's text; the module draws nothing there. */
  legalAside?: LegalAsideRenderer
  /** By listing view, then variant; `default` is the view's own renderer. */
  listingViews?: Record<string, Record<string, ListingViewComponent>>
  /** The hero of a post's page; a post has no hero field. */
  postHero?: PostHeroRenderer
}

/** The renderers a site defined, normalized for the module's sections. */
export type RendererRegistry = {
  readonly blocks: Readonly<Record<string, BlockRendering>>
  readonly heros: Readonly<Record<string, HeroRenderer>>
  readonly legalAside?: LegalAsideRenderer
  readonly listingViews: Readonly<
    Record<string, Readonly<Record<string, ListingViewComponent>>>
  >
  readonly postHero?: PostHeroRenderer
}

/**
 * Returns the renderer registry from the renderers a site names; it is how a
 * site replaces a section's renderer. Passed as `registry`, never a global:
 * the renderers are server components, which no React context reaches.
 */
export const defineRenderers = (
  definitions: RendererDefinitions = {},
): RendererRegistry => ({
  blocks: Object.fromEntries(
    Object.entries(definitions.blocks ?? {}).map(([slug, renderer]) => [
      slug,
      typeof renderer === 'object' && 'component' in renderer
        ? renderer
        : { component: renderer as BlockRenderer },
    ]),
  ),
  heros: { ...definitions.heros },
  ...(definitions.legalAside ? { legalAside: definitions.legalAside } : {}),
  listingViews: Object.fromEntries(
    Object.entries(definitions.listingViews ?? {}).map(([view, variants]) => [
      view,
      { ...variants },
    ]),
  ),
  ...(definitions.postHero ? { postHero: definitions.postHero } : {}),
})

/** The registry where an app passes none: the module's own renderers only. */
export const NO_RENDERERS: RendererRegistry = defineRenderers()
