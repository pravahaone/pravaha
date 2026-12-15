import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'

import { Card, type CardPostData } from './card'

export type CollectionArchiveProps = {
  posts: CardPostData[]
}

/**
 * The posts grid. It supplies no container and no grid of its own: `Section`
 * supplies the container (via the page or `RenderBlocks`) and `CardGrid`
 * supplies the columns.
 */
export function CollectionArchive({ posts }: CollectionArchiveProps) {
  return (
    <CardGrid columns={3}>
      {posts?.map((result, index) => {
        if (typeof result !== 'object' || result === null) return null

        return (
          <li key={index}>
            {/*
              `h-full` because the Card is inside an `<li>` grid item rather
              than being the item itself: `items-stretch` on the grid
              stretches the `<li>`, and the Card has to fill it.
            */}
            <Card className="h-full" doc={result} showTags />
          </li>
        )
      })}
    </CardGrid>
  )
}
