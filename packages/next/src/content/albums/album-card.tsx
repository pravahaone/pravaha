import Link from 'next/link'

import type { Album } from '@pravahaone/payload-content/types'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'

import { Media } from '../media/media'

/**
 * One album in a grid: its cover, title and date, the whole card a link to
 * the album. The cover is drawn from its generated sizes, fetched by the
 * reader's browser, since an album's access may be restricted.
 */
export function AlbumCard({
  album,
  date,
  href,
}: {
  album: Album
  /** The album's date, as the page formats it. */
  date?: string
  href: string
}) {
  const cover =
    album.cover && typeof album.cover === 'object' ? album.cover : null
  return (
    <Card className="h-full overflow-hidden pt-0">
      <Link className="flex h-full flex-col" href={href}>
        {cover && (
          <Media
            className="relative aspect-4/3 w-full overflow-hidden"
            fill
            fromSizes
            imgClassName="object-cover"
            resource={cover as never}
            size="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          />
        )}
        <CardHeader>
          <CardTitle>{album.title}</CardTitle>
          {date && <CardDescription>{date}</CardDescription>}
        </CardHeader>
      </Link>
    </Card>
  )
}
