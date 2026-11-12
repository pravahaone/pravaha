import { cn } from 'cn'

import type { GalleryBlock as GalleryBlockProps } from '@pravahaone/payload-content/types'
import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'

import { Media } from '../media/media'

/** A hand-picked few pictures in a grid, each with its caption beneath. */
export function GalleryBlock({
  className,
  columns,
  pictures,
}: GalleryBlockProps & { className?: string }) {
  const count = columns === '2' ? 2 : columns === '4' ? 4 : 3
  return (
    <CardGrid className={className} columns={count} gap="tight">
      {(pictures ?? []).map((picture, index) =>
        picture.image && typeof picture.image === 'object' ? (
          <li key={picture.id ?? index}>
            <figure>
              <Media
                className="overflow-hidden rounded-lg"
                imgClassName={cn('aspect-4/3 w-full object-cover')}
                resource={picture.image}
                size={`${Math.round(100 / count)}vw`}
              />
              {picture.caption && (
                <figcaption className="mt-2 text-sm text-muted-foreground">
                  {picture.caption}
                </figcaption>
              )}
            </figure>
          </li>
        ) : null,
      )}
    </CardGrid>
  )
}
