import { clsx } from 'cn'

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

import type { Post } from '@pravahaone/payload-content/types'
import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'

import { Card } from '../card'
import { RichText } from '../rich-text'

export type RelatedPostsProps = {
  className?: string
  docs?: Post[]
  introContent?: SerializedEditorState
}

/**
 * Related posts at the end of an article: an optional intro and a two-column
 * card grid.
 *
 * This block supplies no container of its own; whatever renders it does. A
 * container that applied only above `lg` would leave the block full-bleed on
 * smaller screens while its neighbors are contained. Two columns rather
 * than three because related posts sit inside an article's narrower measure,
 * not on an archive page.
 */
export function RelatedPosts({
  className,
  docs,
  introContent,
}: RelatedPostsProps) {
  return (
    <div className={clsx(className)}>
      {introContent && <RichText data={introContent} enableGutter={false} />}

      <CardGrid columns={2}>
        {docs?.map((doc, index) =>
          typeof doc === 'string' ? null : (
            <li key={index}>
              <Card className="h-full" doc={doc} showTags />
            </li>
          ),
        )}
      </CardGrid>
    </div>
  )
}
