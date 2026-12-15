'use client'

import { useEffect, useRef } from 'react'

/**
 * A marker that tells the header when the hero it overlays has scrolled
 * away. A hero that takes the overlay (`getHeaderOverlayAttrs`) renders it
 * as its last child: a one-pixel line one header height above the hero's
 * bottom edge. Once the line passes above the top of the viewport, the
 * hero's `data-header-overlay-visible` turns `false` and the app's CSS gives
 * the header its background back. The observed area extends a viewport
 * downwards, so a hero taller than the screen still counts as visible.
 */
export function HeaderOverlaySentinel() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = ref.current
    const hero = node?.closest<HTMLElement>('[data-header-overlay]')
    if (!node || !hero) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        hero.setAttribute(
          'data-header-overlay-visible',
          entry?.isIntersecting ? 'true' : 'false',
        )
      },
      { rootMargin: '0px 0px 100% 0px', threshold: 0 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 h-px"
      ref={ref}
      style={{ bottom: 'var(--header-bar-height, 0px)' }}
    />
  )
}
