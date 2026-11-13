import Link from 'next/link'

import { Media } from '@pravahaone/next/content'
import type { Publication } from '@pravahaone/payload-publication/types'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'

/**
 * One publication in a listing: cover, kind, title and edition, linking to its
 * page.
 */
export function PublicationCard({
  href,
  kindLabel,
  publication,
}: {
  href: string
  kindLabel: string
  publication: Publication
}) {
  const cover = typeof publication.cover === 'object' ? publication.cover : null
  const edition = [publication.volume, publication.edition]
    .filter(Boolean)
    .join(' · ')
  return (
    <Card className="h-full overflow-hidden">
      <Link className="flex h-full flex-col" href={href}>
        {cover && (
          <Media
            className="aspect-3/4 w-full"
            imgClassName="object-cover"
            resource={cover}
          />
        )}
        <CardHeader>
          <CardDescription>{kindLabel}</CardDescription>
          <CardTitle>{publication.title}</CardTitle>
        </CardHeader>
        {edition && (
          <CardContent>
            <p className="text-sm text-muted-foreground">{edition}</p>
          </CardContent>
        )}
      </Link>
    </Card>
  )
}
