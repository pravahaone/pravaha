import type { ReactNode } from 'react'
import { cn } from 'cn'

/**
 * A responsive grid of equal-width cards, rendered as a list so assistive
 * technology announces how many there are. Callers pass `<li>` children.
 * It uses the named `grid-cols-N` classes, which emit `minmax(0, 1fr)`: a
 * hand-written `1fr` track has a min-content floor and stops being equal on a
 * long word.
 */
export function CardGrid({
  children,
  className,
  columns = 3,
  gap = 'normal',
}: {
  children: ReactNode
  className?: string
  /**
   * Cards per row at the widest breakpoint. Always one on a phone.
   *
   * @default 3
   */
  columns?: 2 | 3 | 4
  /**
   * The space between cards.
   *
   * @default 'normal'
   */
  gap?: 'normal' | 'tight'
}) {
  return (
    <ul
      className={cn(
        'grid grid-cols-1',
        gap === 'tight' ? 'gap-4' : 'gap-6 lg:gap-8',
        columns === 2 && 'md:grid-cols-2',
        columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3',
        columns === 4 && 'sm:grid-cols-2 lg:grid-cols-4',
        className,
      )}
    >
      {children}
    </ul>
  )
}
