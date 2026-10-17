import type { ElementType, ReactNode } from 'react'
import { cn } from 'cn'

/**
 * A band of page content, with the page container inside and padding scaled
 * by the identity's `--rhythm` (`py-section`; a fixed `py-16` ignores it).
 * Padding, not margin, since margins collapse between block siblings but not
 * in a flex or grid parent. `flush` is a prop, not `:first-child`, because a
 * hero or a notice before the section is a sibling too.
 */
export function Section({
  as: Tag = 'section',
  bleed = false,
  children,
  className,
  flush,
  innerClassName,
  space = 'normal',
}: {
  /**
   * The element rendered, `section` by default; a `<div>` when there is no
   * heading, since an unnamed `<section>` is a nameless landmark region.
   */
  as?: ElementType
  /** Whether the content spans the full width, outside the container. */
  bleed?: boolean
  children: ReactNode
  className?: string
  /** The sides with no padding, where it meets the page edge or a neighbor. */
  flush?: 'both' | 'bottom' | 'top'
  innerClassName?: string
  /** The vertical padding, scaled by `--rhythm`; `normal` by default. */
  space?: 'loose' | 'none' | 'normal' | 'tight'
}) {
  const padding = {
    loose: 'py-section-loose',
    none: '',
    normal: 'py-section',
    tight: 'py-section-tight',
  }[space]

  return (
    <Tag
      className={cn(
        padding,
        (flush === 'top' || flush === 'both') && 'pt-0',
        (flush === 'bottom' || flush === 'both') && 'pb-0',
        className,
      )}
    >
      {/* The container is a separate element, so `bleed` keeps the padding. */}
      <div className={cn(!bleed && 'container', innerClassName)}>
        {children}
      </div>
    </Tag>
  )
}
