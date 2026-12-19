import type { SerializedHeadingNode } from '@payloadcms/richtext-lexical'

import { getHeadingText } from '@pravahaone/payload-content/lib'
import type { Page } from '@pravahaone/payload-content/types'

/** Returns whether a hero's text holds a first-level heading with words. */
const hasTopHeading = (richText: Page['hero']['richText']) =>
  ((richText?.root.children ?? []) as SerializedHeadingNode[]).some(
    (node) =>
      node.type === 'heading' && node.tag === 'h1' && getHeadingText(node),
  )

/**
 * The page's title as its `<h1>`, above its hero's text, unless that text
 * holds an `<h1>` of its own, which is then the page's. It sets no color, so
 * over media it takes the hero's. A hero drawn without its page, and a draft
 * with no title, show none.
 */
export function HeroTitle({
  page,
  richText,
}: {
  page?: Page
  richText?: Page['hero']['richText']
}) {
  if (!page?.title || hasTopHeading(richText)) return null

  return (
    <h1 className="mb-6 text-display text-4xl text-balance md:text-5xl">
      {page.title}
    </h1>
  )
}
