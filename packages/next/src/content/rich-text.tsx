import dynamic from 'next/dynamic'
import { cn } from 'cn'

import type {
  DefaultNodeTypes,
  SerializedBlockNode,
  SerializedHeadingNode,
  SerializedInlineBlockNode,
} from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  RichText as ConvertRichText,
  type JSXConverters,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'
import type { Payload } from 'payload'

import { headingAnchors, sayingOf } from '@pravahaone/payload-content/lib'
import type {
  BannerBlock as BannerBlockProps,
  CallToActionBlock as CTABlockProps,
  DocumentsBlock as DocumentsBlockProps,
  GalleryBlock as GalleryBlockProps,
  LegalPlaceholderBlock as LegalPlaceholderBlockProps,
  LegalValueBlock as LegalValueBlockProps,
  MediaBlock as MediaBlockProps,
  QuoteBlock as QuoteBlockProps,
  VideoEmbedBlock as VideoEmbedBlockProps,
} from '@pravahaone/payload-content/types'

import { BannerBlock } from './blocks/banner'
import { CallToActionBlock } from './blocks/call-to-action'
import type { CodeBlockProps } from './blocks/code/component'
import { DocumentsBlock } from './blocks/documents'
import { GalleryBlock } from './blocks/gallery'
import { MediaBlock } from './blocks/media'
import { QuoteView, type QuoteViewProps } from './blocks/quote'
import { QuoteRecordBlock } from './blocks/quote-record'
import { VideoEmbedBlock } from './blocks/video-embed'
import { inlineConverters } from './inline-rich-text'
import { NO_RENDERERS, type RendererRegistry } from './renderers'

type NodeTypes =
  | DefaultNodeTypes
  | SerializedBlockNode<
      | CTABlockProps
      | MediaBlockProps
      | BannerBlockProps
      | CodeBlockProps
      | (Record<string, unknown> & { blockType: string })
    >
  | SerializedInlineBlockNode<LegalValueBlockProps>

/**
 * Dynamic, not a static import. `RichText` is the one shared converter for
 * every rich-text field on the site (posts, pages, legal documents), rendered
 * from a Server Component, so whatever it imports statically ships to every
 * visitor of every page with rich text, not just the rare document that
 * contains a `code` block. A static import would bundle prism-react-renderer
 * (syntax-highlighting themes and grammars) into that shared path.
 * `next/dynamic` still server-renders normally (`ssr: false` is not valid in
 * a Server Component) and gives this converter its own chunk, loaded only on
 * pages whose content reaches the `code` case below.
 */
const CodeBlock = dynamic(() =>
  import('./blocks/code/component').then((mod) => mod.CodeBlock),
)

const textOf = (node: { children?: unknown[]; text?: unknown }): string =>
  typeof node.text === 'string'
    ? node.text
    : ((node.children ?? []) as { children?: unknown[]; text?: unknown }[])
        .map(textOf)
        .join('')

/**
 * A heading renders with an anchor derived from its text (`headingAnchors`),
 * so an in-page table of contents and any other rendering of the same body
 * link to it by the same id; the library's default renders none. One
 * allocator per rendering, so a repeated heading is numbered.
 */
const headingConverter = (): Pick<JSXConverters<NodeTypes>, 'heading'> => {
  const anchorOf = headingAnchors()
  return {
    heading: ({ node, nodesToJSX }) => {
      const Tag = node.tag
      const text = textOf(node as SerializedHeadingNode).trim()
      return (
        <Tag id={text ? anchorOf(text) : undefined}>
          {nodesToJSX({ nodes: node.children })}
        </Tag>
      )
    },
  }
}

/**
 * Renderers by block slug, for one call. Each component receives the block's
 * fields plus a `className`; `never` lets a component declare its own props,
 * since the union of a site's blocks is not known here. A block is
 * drawn by what is passed here, else by the renderer the site's
 * registry names for its slug (`defineRenderers`), else by this module's own.
 */
export type RichTextBlockComponents = Record<string, React.ComponentType<never>>

type BlockFields = Record<string, unknown> & { className?: string }

/**
 * A quote in rich text, drawn by the site's look for `quote` or the
 * module's, from the saying it holds: read again where Payload is at hand,
 * else as the field was read.
 */
const quoteConverter = (registry: RendererRegistry, reading?: Reading) =>
  function QuoteInRichText({
    node,
  }: {
    node: SerializedBlockNode<QuoteBlockProps>
  }) {
    const View =
      (registry.blocks.quote?.component as
        | React.ComponentType<QuoteViewProps>
        | undefined) ?? QuoteView
    if (reading) {
      return (
        <QuoteRecordBlock
          className="col-start-2"
          {...node.fields}
          locale={reading.locale}
          payload={reading.payload}
          View={View}
        />
      )
    }
    const saying = sayingOf(node.fields)
    return saying ? <View className="col-start-2" saying={saying} /> : null
  }

/**
 * Payload and the page's language, where the field is drawn on the server,
 * for a block that reads before it draws.
 */
type Reading = { locale: string; payload: Payload }

const jsxConverters =
  (
    registry: RendererRegistry,
    blocks: RichTextBlockComponents,
    reading?: Reading,
  ): JSXConvertersFunction<NodeTypes> =>
  ({ defaultConverters }) => ({
    ...inlineConverters({ defaultConverters }),
    ...headingConverter(),
    blocks: {
      banner: ({ node }: { node: SerializedBlockNode<BannerBlockProps> }) => (
        <BannerBlock className="col-start-2 mb-4" {...node.fields} />
      ),
      mediaBlock: ({
        node,
      }: {
        node: SerializedBlockNode<MediaBlockProps>
      }) => (
        <MediaBlock
          className="col-span-3 col-start-1"
          imgClassName="m-0"
          {...node.fields}
          captionClassName="mx-auto max-w-measure"
          /*
            No gutter or container props: containment belongs to the parent,
            here the prose column and in `RenderBlocks` the `Section`.
          */
        />
      ),
      code: ({ node }: { node: SerializedBlockNode<CodeBlockProps> }) => (
        <CodeBlock className="col-start-2" {...node.fields} />
      ),
      cta: ({ node }: { node: SerializedBlockNode<CTABlockProps> }) => (
        <CallToActionBlock {...node.fields} />
      ),
      quote: quoteConverter(registry, reading),
      gallery: ({ node }: { node: SerializedBlockNode<GalleryBlockProps> }) => (
        <GalleryBlock
          className="col-span-3 col-start-1 my-8"
          {...node.fields}
        />
      ),
      videoEmbed: ({
        node,
      }: {
        node: SerializedBlockNode<VideoEmbedBlockProps>
      }) => <VideoEmbedBlock className="col-start-2 my-8" {...node.fields} />,
      documents: ({
        node,
      }: {
        node: SerializedBlockNode<DocumentsBlockProps>
      }) => <DocumentsBlock className="col-start-2 my-8" {...node.fields} />,
      // A legal document's starting text never publishes with one; a
      // draft's preview shows its note where it stands.
      legalPlaceholder: ({
        node,
      }: {
        node: SerializedBlockNode<LegalPlaceholderBlockProps>
      }) => (
        <aside className="col-start-2 my-8 rounded-md border border-dashed p-4 text-muted-foreground">
          {node.fields.note}
        </aside>
      ),
      // After this module's own, so a named renderer replaces one.
      ...Object.fromEntries(
        Object.entries({
          ...Object.fromEntries(
            Object.entries(registry.blocks)
              // A quote's renderer is handed the saying, above.
              .filter(([slug]) => slug !== 'quote')
              .map(([slug, { component }]) => [slug, component]),
          ),
          ...blocks,
        }).map(([slug, Component]) => {
          const Block = Component as React.ComponentType<BlockFields>

          return [
            slug,
            ({ node }: { node: { fields: Record<string, unknown> } }) => (
              <Block className="my-4" {...node.fields} />
            ),
          ]
        }),
      ),
    },
    // A value a legal document states, as it was stored when saved: the
    // published text never changes by itself. A feature tag prints nothing.
    inlineBlocks: {
      legalFeature: () => null,
      legalValue: ({
        node,
      }: {
        node: SerializedInlineBlockNode<LegalValueBlockProps>
      }) => node.fields.value ?? '',
    },
  })

type Props = {
  /** Renderers for blocks a site added to the editor, by block slug. */
  blocks?: RichTextBlockComponents
  data: SerializedEditorState
  enableGutter?: boolean
  enableProse?: boolean
  /**
   * Payload and the page's language, where the field is drawn on the
   * server: a quote that picked a record is read again with them, so who
   * said it shows.
   */
  reading?: Reading
  /**
   * The site's renderers, from `defineRenderers`, for the blocks its editors
   * embed.
   */
  registry?: RendererRegistry
} & React.HTMLAttributes<HTMLDivElement>

/**
 * A rich-text field rendered with the site's converters: headings, links
 * that resolve a document's site path, uploads, and the blocks an editor
 * embedded, drawn by the site's registry over this module's own.
 */
export function RichText(props: Props) {
  const {
    blocks = {},
    className,
    enableProse = true,
    enableGutter = true,
    reading,
    registry = NO_RENDERERS,
    ...rest
  } = props
  return (
    <ConvertRichText
      converters={jsxConverters(registry, blocks, reading)}
      className={cn(
        'payload-richtext',
        enableGutter && 'container',
        /*
          `prose` sets its own values where the identity declares some: a 65ch
          cap where it declares `--measure`, the body face at weight 800 on
          headings where it declares a display face. `max-w-measure` and
          `prose-display` restore the identity's values and must follow `prose`.
          `cn` does not know the theme's named utilities, so the width is
          decided by this expression alone, never through a caller's className.
        */
        enableProse &&
          'md:prose-md prose max-w-measure prose-display dark:prose-invert',
        className,
      )}
      {...rest}
    />
  )
}
