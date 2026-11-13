import Link from 'next/link'

import type {
  Publication,
  PublicationEntry,
} from '@pravahaone/payload-publication/types'

/**
 * The parts of a series, across the publications that carry them, with the
 * part being read marked. `hrefOf` maps a part to its page, since the
 * locale prefix is the app's.
 */
export function SeriesParts({
  current,
  hrefOf,
  label,
  parts,
  partLabel,
}: {
  current: number | string
  hrefOf: (publication: Publication, entry: PublicationEntry) => string
  label: string
  parts: readonly (PublicationEntry & { publication: Publication })[]
  partLabel: (part: number) => string
}) {
  if (parts.length < 2) return null
  return (
    <nav aria-label={label} className="rounded-lg border border-border p-4">
      <p className="mb-2 font-medium">{label}</p>
      <ol className="flex list-none flex-col gap-1 p-0 text-sm">
        {parts.map((part) => (
          <li key={part.id}>
            {part.id === current ? (
              <span aria-current="page" className="font-semibold">
                {part.part != null && `${partLabel(part.part)}: `}
                {part.title}
              </span>
            ) : (
              <Link
                className="hover:underline"
                href={hrefOf(part.publication, part)}
              >
                {part.part != null && `${partLabel(part.part)}: `}
                {part.title}
                <span className="text-muted-foreground">
                  {' '}
                  · {part.publication.title}
                </span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
