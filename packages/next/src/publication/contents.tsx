import Link from 'next/link'
import { cn } from 'cn'

import type { EntryNode } from '@pravahaone/payload-publication/lib'

/**
 * The contents of a publication as a nested list of links, one per
 * published entry the reader may open. `base` is the publication's own
 * page, locale included; an entry's link is its path under it.
 */
export function Contents({
  base,
  className,
  current,
  label,
  numbers,
  tree,
}: {
  base: string
  className?: string
  /** The path of the entry being read, marked as the current page. */
  current?: string
  /** The accessible name of the navigation region. */
  label: string
  /**
   * Each entry's number by id (`getEntryNumbers`), where its kind is numbered.
   */
  numbers?: ReadonlyMap<string, string>
  tree: readonly EntryNode[]
}) {
  if (tree.length === 0) return null
  return (
    <nav aria-label={label} className={cn('text-foreground', className)}>
      <ContentsList
        base={base}
        current={current}
        numbers={numbers}
        tree={tree}
      />
    </nav>
  )
}

function ContentsList({
  base,
  current,
  depth = 0,
  numbers,
  tree,
}: {
  base: string
  current?: string
  depth?: number
  numbers?: ReadonlyMap<string, string>
  tree: readonly EntryNode[]
}) {
  return (
    <ol
      className={cn(
        'flex list-none flex-col gap-2 p-0',
        depth > 0 && 'ms-4 mt-2',
      )}
    >
      {tree.map(({ children, entry }) => (
        <li key={entry.id}>
          <Link
            aria-current={entry.path === current ? 'page' : undefined}
            className={cn(
              'block rounded-md hover:underline',
              entry.path === current && 'font-semibold',
            )}
            href={`${base}/${entry.path}`}
          >
            {numbers?.has(String(entry.id)) && (
              <>
                <span className="tabular-nums">
                  {numbers.get(String(entry.id))}
                </span>{' '}
              </>
            )}
            {entry.title}
          </Link>
          {entry.standfirst && depth === 0 && (
            <p className="text-sm text-muted-foreground">{entry.standfirst}</p>
          )}
          {children.length > 0 && (
            <ContentsList
              base={base}
              current={current}
              depth={depth + 1}
              numbers={numbers}
              tree={children}
            />
          )}
        </li>
      ))}
    </ol>
  )
}
