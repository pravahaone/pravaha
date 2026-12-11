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
 * The site-wide default editor, for every rich-text field without its own.
 *
 * Headings `h2`–`h4` are enabled: Lexical can only parse node types its
 * features register, while nothing stops a heading being written to a field
 * by the seed, the API or a paste: a field without the feature accepts
 * content it can never open again. `h1` is excluded because the document
 * title owns it. A field that must not allow headings declares its own
 * editor.
 *
 * A run of text may be marked with its language, where the site lists
 * languages, so a run in another language carries `lang` on the site.
 *
 * @param linkCollections The collections an internal link may point at.
 * @param languages The languages a run may be marked in; none offers no mark.
 */
export const defaultEditor = ({
  languages = MARKED_LANGUAGES,
  linkCollections,
}: {
  languages?: readonly MarkedLanguage[]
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
