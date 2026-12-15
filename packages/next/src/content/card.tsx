import { Fragment } from 'react'
import { cn } from 'cn'

import { buildPostPath } from '@pravahaone/payload-content/lib'
import type { Post } from '@pravahaone/payload-content/types'
import {
  Card as CardComponent,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'

import { CMSLink } from './link'
import { Media } from './media/media'

export type CardPostData = Pick<
  Post,
  'meta' | 'path' | 'slug' | 'title' | 'tags'
>

/**
 * A post as a card: its picture, tags, title and description, the whole
 * card a link to the post; the unit of the archive grid and the related
 * posts.
 */
export function Card({
  className,
  doc,
  showTags,
  title: titleFromProps,
  ...props
}: React.ComponentProps<typeof CardComponent> & {
  doc?: CardPostData
  showTags?: boolean
}) {
  const { meta, path, slug, title, tags } = doc || {}
  const { description, image: metaImage } = meta || {}

  const hasTags = tags && Array.isArray(tags) && tags.length > 0
  const titleToUse = titleFromProps || title
  const sanitizedDescription = description?.replace(/\s/g, ' ') // every whitespace character as a space
  // A post answers at its stored address.
  const href = buildPostPath({ path, slug })

  return (
    <CardComponent
      className={cn('relative isolate overflow-hidden pt-0', className)}
      {...props}
    >
      {metaImage && typeof metaImage !== 'string' && (
        <CardHeader className="p-0">
          <Media resource={metaImage} size="33vw" />
        </CardHeader>
      )}
      <CardContent className="prose dark:prose-invert">
        {titleToUse && (
          <CardTitle>
            <h3 className="mt-3">
              <CMSLink
                appearance="inline"
                className="not-prose before:absolute before:inset-0"
                url={href}
              >
                {titleToUse}
              </CMSLink>
            </h3>
          </CardTitle>
        )}
        {description && (
          <CardDescription className="mt-2">
            {sanitizedDescription}
          </CardDescription>
        )}
      </CardContent>

      {showTags && hasTags && (
        <CardFooter className="text-sm uppercase">
          {tags
            ?.filter((tag) => typeof tag === 'object')
            .map((tag, index, filtered) => {
              const { title = 'Untitled' } = tag
              return (
                <Fragment key={index}>
                  {title}
                  {index < filtered.length - 1 && ', '}
                </Fragment>
              )
            })}
        </CardFooter>
      )}
    </CardComponent>
  )
}
