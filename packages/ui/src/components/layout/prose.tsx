import type { ReactNode } from 'react'
import { cn } from 'cn'

/**
 * Body copy at a readable line length. It takes the identity's line length
 * (`max-w-measure`) over `prose`'s fixed 65ch, and the identity's face for
 * its headings. To fill the column, pass `width="full"`, not `max-w-none`,
 * which `cn` does not merge with `max-w-measure`.
 */
export function Prose({
  as: Tag = 'div',
  children,
  className,
  size = 'base',
  width = 'measure',
}: {
  as?: 'article' | 'div' | 'section'
  children: ReactNode
  className?: string
  /**
   * The text size; `lede`, one size up and muted, has no prose styling.
   *
   * @default 'base'
   */
  size?: 'base' | 'lede' | 'small'
  /**
   * The line length: the identity's, or the whole column with `full`.
   *
   * @default 'measure'
   */
  width?: 'full' | 'measure'
}) {
  if (size === 'lede') {
    // A lede is one paragraph; `prose` would add margins and a heading scale.
    return (
      <Tag
        className={cn(
          'text-lg text-muted-foreground',
          width === 'measure' && 'max-w-measure',
          className,
        )}
      >
        {children}
      </Tag>
    )
  }

  return (
    <Tag
      className={cn(
        'prose prose-display dark:prose-invert',
        size === 'small' && 'prose-sm',
        width === 'measure' ? 'max-w-measure' : 'max-w-none',
        className,
      )}
    >
      {children}
    </Tag>
  )
}
