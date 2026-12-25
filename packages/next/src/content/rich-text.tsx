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

import { getSaying, numberFootnotes } from '@pravahaone/payload-content/lib'
import type {
  BannerBlock as BannerBlockProps,
  CallToActionBlock as CTABlockProps,
  DocumentsBlock as DocumentsBlockProps,
  FootnoteBlock,
  GalleryBlock as GalleryBlockProps,
  LegalPlaceholderBlock as LegalPlaceholderBlockProps,
  LegalValueBlock as LegalValueBlockProps,
  MediaBlock as MediaBlockProps,
  QuoteBlock as QuoteBlockProps,
  VideoEmbedBlock as VideoEmbedBlockProps,
} from '@pravahaone/payload-content/types'

import { addHeadingAnchors } from './add-heading-anchors'
import { BannerBlock } from './blocks/banner'
import { CallToActionBlock } from './blocks/call-to-action'
import type { CodeBlockProps } from './blocks/code/code-block'
import { DocumentsBlock } from './blocks/documents'
import { GalleryBlock } from './blocks/gallery'
import { MediaBlock } from './blocks/media'
import { QuoteView, type QuoteViewProps } from './blocks/quote'
import { QuoteRecordBlock } from './blocks/quote-record'
import { VideoEmbedBlock } from './blocks/video-embed'
import { FootnoteReference, Footnotes } from './footnotes'
import { inlineConverters } from './inline-rich-text'
import { Media } from './media/media'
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
  | SerializedInlineBlockNode<FootnoteBlock | LegalValueBlockProps>

/**
 * The code block's renderer, loaded with `next/dynamic` so that
 * prism-react-renderer ships only to pages whose rich text holds a `code`
 * block: `RichText` renders every rich-text field from a Server Component,
 * and a static import would bundle it for all of them. `next/dynamic` still
 * renders on the server (`ssr: false` is not valid in a Server Component).
 */
const CodeBlock = dynamic(() =>
  import('./blocks/code/code-block').then((mod) => mod.CodeBlock),
)

/**
 * The heading converter, which gives each heading the anchor
 * `addHeadingAnchors` derived from its text, so an in-page table of contents
 * links to it by the same id; the library's default gives none.
 */
const headingConverter: Pick<JSXConverters<NodeTypes>, 'heading'> = {
  heading: ({ node, nodesToJSX }) => {
    const Tag = node.tag
    return (
      <Tag id={(node as SerializedHeadingNode & { anchor?: string }).anchor}>
        {nodesToJSX({ nodes: node.children })}
      </Tag>
    )
  },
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
 * Returns the converter for a quote in rich text, drawn by the site's
 * renderer for `quote` or the module's, from the saying it holds: read again
 * where Payload is at hand, else as the field was read.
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
          className="not-prose col-start-2"
          {...node.fields}
          locale={reading.locale}
          payload={reading.payload}
          View={View}
        />
      )
    }
    const saying = getSaying(node.fields)
    return saying ? (
      <View className="not-prose col-start-2" saying={saying} />
    ) : null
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
    ...headingConverter,
    // A picture or a file set in the text, drawn by this module's `Media`
    // with its caption under it. The library's own offers a narrow screen
    // every size stored for a picture, a cropped one among them, and draws
    // no caption.
    upload: ({ node }) => {
      const file = node.value as MediaBlockProps['media']
      if (!file || typeof file !== 'object') return null
      return (
        <figure>
          <Media htmlElement={null} resource={file} />
          {file.caption && (
            <figcaption>
              <RichText
                data={file.caption}
                enableGutter={false}
                enableProse={false}
              />
            </figcaption>
          )}
        </figure>
      )
    },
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
        <CallToActionBlock className="col-start-2 my-8" {...node.fields} />
      ),
      // `not-prose` on a quote, a gallery and a list of files keeps the
      // text's typography to what was typed: it would give the quote a
      // second bar, and the other two the markers and indent of a typed list.
      quote: quoteConverter(registry, reading),
      gallery: ({ node }: { node: SerializedBlockNode<GalleryBlockProps> }) => (
        <GalleryBlock
          className="not-prose col-span-3 col-start-1 my-8"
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
      }) => (
        <DocumentsBlock
          className="not-prose col-start-2 my-8"
          {...node.fields}
        />
      ),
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
      footnote: ({
        node,
      }: {
        node: SerializedInlineBlockNode<FootnoteBlock>
      }) => {
        const { number } = node as { number?: number }
        return number ? <FootnoteReference number={number} /> : null
      },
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
 * embedded, drawn by the site's registry over this module's own. The notes
 * of its footnotes follow it, unless the page numbered them (`Footnotes`).
 */
export function RichText(props: Props) {
  const {
    blocks = {},
    className,
    data,
    enableProse = true,
    enableGutter = true,
    reading,
    registry = NO_RENDERERS,
    ...rest
  } = props
  const { footnotes, value } = numberFootnotes(data)
  return (
    <>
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
          enableProse && 'prose max-w-measure prose-display dark:prose-invert',
          className,
        )}
        data={addHeadingAnchors(value)}
        {...rest}
      />
      {footnotes.length > 0 && (
        <div className={cn(enableGutter && 'container')}>
          <Footnotes footnotes={footnotes} />
        </div>
      )}
    </>
  )
}
