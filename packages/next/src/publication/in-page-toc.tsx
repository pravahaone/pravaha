'use client'

import { useEffect, useState } from 'react'
import { cn } from 'cn'

import type { Heading } from '@pravahaone/payload-publication/lib'

/**
 * The headings of the entry being read, as anchors, with the one in view
 * marked. The ids are the anchors the page derives from each heading's
 * text (`extractHeadings`, the same allocator the renderer uses), so the
 * table links to what the page renders.
 */
export function InPageToc({
  className,
  headings,
  label,
}: {
  className?: string
  headings: readonly Heading[]
  label: string
}) {
  const [active, setActive] = useState<string | undefined>(headings[0]?.id)

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null)
    if (elements.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '0px 0px -70% 0px' },
    )
    for (const element of elements) observer.observe(element)
    return () => observer.disconnect()
  }, [headings])

  if (headings.length < 2) return null
  const minimum = Math.min(...headings.map((heading) => heading.level))
  return (
    <nav aria-label={label} className={cn('text-sm', className)}>
      <ol className="flex list-none flex-col gap-1 p-0">
        {headings.map((heading) => (
          <li
            key={heading.id}
            style={{
              paddingInlineStart: `${(heading.level - minimum) * 0.75}rem`,
            }}
          >
            <a
              aria-current={heading.id === active ? 'location' : undefined}
              className={cn(
                'block text-muted-foreground hover:text-foreground hover:underline',
                heading.id === active && 'font-semibold text-foreground',
              )}
              href={`#${heading.id}`}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
