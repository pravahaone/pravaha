'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'

import { Button } from '@pravahaone/ui/components/ui/button'

import { CMSLink } from '../../link'
import type { ListingViewProps } from '../listing-view-props'

/** The map itself, loaded with MapLibre only once a visitor asks for it. */
const MapCanvas = dynamic(() => import('./map-canvas'), {
  loading: () => (
    <div className="aspect-4/3 w-full animate-pulse rounded-lg bg-muted sm:aspect-video" />
  ),
  ssr: false,
})

/**
 * Returns the host the base map is drawn from, as a visitor is told before
 * it loads.
 */
const getHost = (style: string): string => {
  try {
    return new URL(style).host
  } catch {
    return style
  }
}

/**
 * The map view: the items with coordinates as pins, each kind with its
 * icon, a popup linking where the item says. The base map is a third
 * party's request, so nothing of it loads until the visitor asks, unless
 * the site said not to ask: then it loads as it nears the screen. The same
 * places are listed beneath as links, for a reader who never opens the map
 * or cannot see it. Needs coordinates: the block offers it only to
 * collections that have them.
 */
export function MapView({ items, map }: ListingViewProps) {
  const t = useTranslations('content.listing.map')
  const [shown, setShown] = useState(false)
  const unasked = map?.ask === false
  // The button that showed the map is gone: focus goes to the map instead.
  // A map that showed itself takes no focus from where the reader is.
  const placed = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (shown && !unasked) placed.current?.focus()
  }, [shown, unasked])
  // Unasked, the map loads once it nears the screen, not with the page.
  const waiting = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!unasked || shown || !waiting.current) return
    const near = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown(true)
      },
      { rootMargin: '200px' },
    )
    near.observe(waiting.current)
    return () => near.disconnect()
  }, [unasked, shown])
  const pinned = items.filter((item) => item.coordinates)
  if (!map || pinned.length === 0) return null

  return (
    <div className="flex flex-col gap-6">
      {shown ? (
        <div aria-label={t('title')} ref={placed} role="region" tabIndex={-1}>
          <MapCanvas items={pinned} styles={map} />
        </div>
      ) : unasked ? (
        <div
          className="aspect-4/3 w-full rounded-lg bg-muted sm:aspect-video"
          ref={waiting}
        />
      ) : (
        <div className="flex aspect-4/3 w-full flex-col items-center justify-center gap-3 rounded-lg bg-muted p-6 text-center sm:aspect-video">
          <Button onClick={() => setShown(true)} type="button">
            {t('show')}
          </Button>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t('loadsFrom', { host: getHost(map.style) })}
          </p>
        </div>
      )}
      <ul
        aria-label={t('places')}
        className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3"
      >
        {pinned.map((item) => (
          <li className="flex flex-col" key={`${item.collection}:${item.id}`}>
            {item.href ? (
              <CMSLink appearance="inline" url={item.href}>
                {item.title}
              </CMSLink>
            ) : (
              <span>{item.title}</span>
            )}
            {item.location && (
              <span className="text-sm text-muted-foreground">
                {item.location}
              </span>
            )}
            {item.summary && (
              <span className="line-clamp-2 text-sm text-muted-foreground">
                {item.summary}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
