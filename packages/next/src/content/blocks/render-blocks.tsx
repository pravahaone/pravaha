import { Fragment, type ComponentProps } from 'react'

import type { Payload } from 'payload'

import type { Page } from '@pravahaone/payload-content/types'
import { Section } from '@pravahaone/ui/components/layout/section'

import { NO_RENDERERS, type RendererRegistry } from '../renderers'
import { CallToActionBlock } from './call-to-action'
import { ContentBlock } from './content'
import { DocumentsBlock } from './documents'
import { FormBlock } from './form/form-block'
import { GalleryBlock } from './gallery'
import { ListingBlock } from './listing'
import { MediaBlock } from './media'
import { PersonFactsBlock, type PersonFactsViewProps } from './person-facts'
import type { QuoteViewProps } from './quote'
import { QuoteRecordBlock } from './quote-record'
import { VideoEmbedBlock } from './video-embed'

const blockComponents = {
  content: ContentBlock,
  cta: CallToActionBlock,
  documents: DocumentsBlock,
  formBlock: FormBlock,
  gallery: GalleryBlock,
  mediaBlock: MediaBlock,
  videoEmbed: VideoEmbedBlock,
}

/**
 * Vertical rhythm per block type. `Section` supplies the container and the
 * spacing, so no block carries its own `container` or margin.
 */
const SPACE: Record<string, ComponentProps<typeof Section>['space']> = {
  // `cta` is tight, being a bordered card already; an image is loose, so it
  // does not read as part of the paragraph above.
  content: 'normal',
  cta: 'tight',
  documents: 'normal',
  formBlock: 'normal',
  gallery: 'loose',
  personFacts: 'normal',
  listing: 'normal',
  mediaBlock: 'loose',
  quote: 'normal',
  videoEmbed: 'loose',
}

/** Blocks that want a narrower measure than the container gives. */
const NARROW: Record<string, string> = {
  // A form is read and filled one field at a time; full container width makes
  // labels drift far from their inputs.
  formBlock: 'lg:max-w-[48rem]',
  // A saying reads as a paragraph; full width makes it a banner.
  quote: 'lg:max-w-measure',
}

const unrendered = new Set<string>()

/**
 * Warns once per slug that a block has no renderer and draws nothing, since
 * the page that holds it would otherwise warn on every request.
 */
const reportUnrendered = (slug: string): void => {
  if (unrendered.has(slug)) return
  unrendered.add(slug)
  // eslint-disable-next-line no-console -- a section has no Payload instance to log through
  console.warn(
    `[content] no look for block "${slug}" (a page layout); it draws nothing. Name one in defineRenderers.`,
  )
}

/**
 * A page's layout of blocks, each drawn by the renderer the site's
 * `registry` names for its slug (`defineRenderers`), else by the module's
 * own; `components` overrides both for one call. Every block receives the
 * page's `locale` and the `document` it is on.
 *
 * Three blocks of the module's receive `payload`, since they read before they
 * draw: the listing block, with the registry for its views; a person's facts;
 * and a quote. For the last two the renderer is handed what was read. A
 * renderer the registry names with `payload: true` receives it too. The form
 * block is a client component, which a Payload instance cannot reach.
 */
export function RenderBlocks({
  blocks,
  components = {},
  document,
  locale,
  payload,
  registry = NO_RENDERERS,
}: {
  blocks: Page['layout'][0][]
  components?: Record<string, React.ComponentType<Record<string, unknown>>>
  /**
   * The document the blocks are on, handed to every block: a listing of
   * the children of this page needs to know which page this is.
   */
  document?: { collection: string; id: string }
  /**
   * The page's locale, handed to every block: a block that renders in a
   * language takes it from here rather than from the request, which a
   * static page rendered on demand does not have.
   */
  locale: string
  payload: Payload
  /** The site's renderers, from `defineRenderers`. */
  registry?: RendererRegistry
}) {
  const renderers: Record<string, React.ComponentType<never>> = {
    ...blockComponents,
    listing: (
      props: Omit<
        React.ComponentProps<typeof ListingBlock>,
        'payload' | 'registry'
      >,
    ) => <ListingBlock {...props} payload={payload} registry={registry} />,
    ...Object.fromEntries(
      Object.entries(registry.blocks).map(([slug, { component }]) => [
        slug,
        component,
      ]),
    ),
    // After the registry: a site's renderer of the facts, or of a quote,
    // draws what this reads, rather than replacing the read.
    quote: (
      props: Omit<
        React.ComponentProps<typeof QuoteRecordBlock>,
        'payload' | 'View'
      >,
    ) => (
      <QuoteRecordBlock
        {...props}
        payload={payload}
        View={
          registry.blocks.quote?.component as
            | React.ComponentType<QuoteViewProps>
            | undefined
        }
      />
    ),
    personFacts: (
      props: Omit<
        React.ComponentProps<typeof PersonFactsBlock>,
        'payload' | 'View'
      >,
    ) => (
      <PersonFactsBlock
        {...props}
        payload={payload}
        View={
          registry.blocks.personFacts?.component as
            | React.ComponentType<PersonFactsViewProps>
            | undefined
        }
      />
    ),
    ...(components as Record<string, React.ComponentType<never>>),
  }
  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (!hasBlocks) return null

  return (
    <Fragment>
      {blocks.map((block, index) => {
        const { blockType } = block

        const Block = blockType ? renderers[blockType] : undefined
        if (!Block) {
          if (blockType) reportUnrendered(blockType)
          return null
        }
        const rendering = registry.blocks[blockType]
        const props = {
          ...block,
          document,
          locale,
          ...(rendering?.payload ? { payload } : {}),
        }

        return (
          <Section
            // `<div>`: a nameless `<section>` is an anonymous region, and a
            // page of them lists identical landmarks.
            as="div"
            // The first block keeps its top rhythm, since nothing above it
            // carries bottom spacing.
            innerClassName={rendering?.narrow ?? NARROW[blockType]}
            key={index}
            space={rendering?.space ?? SPACE[blockType] ?? 'normal'}
          >
            {/* @ts-expect-error the block union does not narrow to each component's props */}
            <Block {...props} />
          </Section>
        )
      })}
    </Fragment>
  )
}
