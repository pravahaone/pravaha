import {
  BlocksFeature,
  convertMarkdownToLexical,
  editorConfigFactory,
  HeadingFeature,
  OrderedListFeature,
  UnorderedListFeature,
  type DefaultTypedEditorState,
} from '@payloadcms/richtext-lexical'
import type { SanitizedConfig } from 'payload'

/**
 * A function that turns the seed's Markdown into rich text. Payload
 * generates a node union per richText field, so `T` is inferred from the
 * field the value is assigned to, and is `DefaultTypedEditorState` where
 * there is none.
 */
export type Markdown = <T = DefaultTypedEditorState>(markdown: string) => T

/**
 * Returns the seed's Markdown reader: Payload's converter, with the root
 * editor's features and every node the seeded fields hold between them:
 * headings from `#`, lists, and a post's banner, code and media blocks in
 * their own Markdown (`<banner style="info">…</banner>`, a fenced block,
 * `<mediaBlock media="…"/>`). A field validates what it is given on
 * `payload.create`, so a value holds only what its own editor allows.
 */
export const createMarkdownReader = (config: SanitizedConfig): Markdown => {
  const editorConfig = editorConfigFactory.fromFeatures({
    config,
    features: ({ rootFeatures }) => [
      ...rootFeatures,
      HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
      OrderedListFeature(),
      UnorderedListFeature(),
      BlocksFeature({ blocks: ['banner', 'code', 'mediaBlock'] }),
    ],
  })
  return <T>(markdown: string) =>
    convertMarkdownToLexical({ editorConfig, markdown }) as T
}
