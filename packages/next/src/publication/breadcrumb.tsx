import { Fragment } from 'react'
import Link from 'next/link'

/** The trail from the publication to the entry being read. */
export function Breadcrumb({
  items,
  label,
}: {
  /** Root first; the last item is the current page and is not linked. */
  items: readonly { href?: string; title: string }[]
  label: string
}) {
  return (
    <nav aria-label={label} className="text-sm text-muted-foreground">
      <ol className="flex list-none flex-wrap gap-1 p-0">
        {items.map((item, index) => (
          <Fragment key={`${item.href ?? ''}:${item.title}`}>
            {index > 0 && <li aria-hidden>/</li>}
            <li>
              {item.href && index < items.length - 1 ? (
                <Link className="hover:underline" href={item.href}>
                  {item.title}
                </Link>
              ) : (
                <span aria-current="page">{item.title}</span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
