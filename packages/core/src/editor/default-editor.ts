import {
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  LinkFeature,
  ParagraphFeature,
  StrikethroughFeature,
  SubscriptFeature,
  SuperscriptFeature,
  UnderlineFeature,
} from '@payloadcms/richtext-lexical'
import type { CollectionSlug } from 'payload'

import {
  languageMarkFeature,
  MARKED_LANGUAGES,
  type MarkedLanguage,
} from './languages'

/**
 * Returns the sitewide default editor, for every rich-text field without its
 * own.
 *
 * Headings `h2`–`h4` are on: Lexical parses only the nodes its features
 * register, and a heading can arrive from the seed, the API or a paste, so a
 * field without the feature could not open its own content again. `h1` is
 * the document title's. A run of text may be marked with its language.
 */
export const defaultEditor = ({
  languages = MARKED_LANGUAGES,
  linkCollections,
}: {
  /**
   * The languages a run may be marked in; none offers no mark.
   * @default []
   */
  languages?: readonly MarkedLanguage[]
  /** The collections an internal link may point at. */
  linkCollections: CollectionSlug[]
}) =>
  lexicalEditor({
    features: [
      ...(languages.length > 0 ? [languageMarkFeature(languages)] : []),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
      ParagraphFeature(),
      HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
      UnderlineFeature(),
      BoldFeature(),
      ItalicFeature(),
      StrikethroughFeature(),
      SuperscriptFeature(),
      SubscriptFeature(),
      // Payload's link fields as they are: `url` required, validated and
      // encoded where it is not a URL, hidden for an internal link.
      LinkFeature({ enabledCollections: linkCollections }),
    ],
  })
