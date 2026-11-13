import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'

import type { PublicationEntry } from '@pravahaone/payload-publication/types'

/** Links to the entries before and after the one being read. */
export function EntryNavigation({
  base,
  labels,
  next,
  previous,
}: {
  base: string
  labels: { next: string; previous: string }
  next?: PublicationEntry
  previous?: PublicationEntry
}) {
  if (!next && !previous) return null
  return (
    <nav
      aria-label={`${labels.previous} / ${labels.next}`}
      className="flex justify-between gap-4"
    >
      {previous ? (
        <Link
          className="flex items-center gap-2 hover:underline"
          href={`${base}/${previous.path}`}
          rel="prev"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          <span>
            <span className="block text-xs text-muted-foreground uppercase">
              {labels.previous}
            </span>
            {previous.title}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link
          className="flex items-center gap-2 text-end hover:underline"
          href={`${base}/${next.path}`}
          rel="next"
        >
          <span>
            <span className="block text-xs text-muted-foreground uppercase">
              {labels.next}
            </span>
            {next.title}
          </span>
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      )}
    </nav>
  )
}
