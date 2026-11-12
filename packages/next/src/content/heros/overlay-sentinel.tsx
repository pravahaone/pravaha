'use client'

import { useEffect, useRef } from 'react'

/**
 * Tells the header when the hero it overlays has scrolled away. A hero that
 * opts into the overlay (`headerOverlayAttrs`) renders this as its last
 * child: a one-pixel line one header-bar height above the hero's bottom
 * edge. While the line is at or below the top of the viewport the bar stays
 * transparent; once it passes above, the hero's `data-header-overlay-visible`
 * turns `false` and the header's background returns
 * (`apps/starter/src/app/(frontend)/app.css`). The root extends a viewport
 * downwards, so a hero taller than the screen still counts as visible: only
 * the line leaving through the top ends the overlay.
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
