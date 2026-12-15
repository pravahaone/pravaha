'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import { useState } from 'react'
import { Map, Marker, NavigationControl, Popup } from '@vis.gl/react-maplibre'
import { DynamicIcon, type IconName } from 'lucide-react/dynamic'
import { setWorkerUrl } from 'maplibre-gl'
import { useTranslations } from 'next-intl'

import type {
  ListingContext,
  ListingItem,
} from '@pravahaone/payload-content/lib'
import { useColorScheme } from '@pravahaone/theme/react'

import { CMSLink } from '../../link'

type Pinned = ListingItem & {
  coordinates: NonNullable<ListingItem['coordinates']>
}

/** Returns where the map opens: on the one pin, or with every pin in view. */
const getMapView = (items: readonly Pinned[]) => {
  if (items.length === 1) {
    const [{ coordinates }] = items as [Pinned]
    return {
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      zoom: 13,
    }
  }
  const latitudes = items.map(({ coordinates }) => coordinates.latitude)
  const longitudes = items.map(({ coordinates }) => coordinates.longitude)
  return {
    bounds: [
      Math.min(...longitudes),
      Math.min(...latitudes),
      Math.max(...longitudes),
      Math.max(...latitudes),
    ] as [number, number, number, number],
    fitBoundsOptions: { maxZoom: 14, padding: 48 },
  }
}

/**
 * The map, drawn by MapLibre through vis.gl's React layer from the
 * site's style: a pin per item, a button the keyboard reaches and a
 * screen reader names, showing its kind's icon; a popup that links where
 * the item says. The map's own controls speak the page's language. The
 * page does not scroll-zoom it; the buttons do.
 */
export default function MapCanvas({
  items,
  styles,
}: {
  items: readonly ListingItem[]
  styles: NonNullable<ListingContext['map']>
}) {
  const t = useTranslations('content.listing.map')
  // Before the map is made, which is after this renders: where MapLibre
  // loads its worker from, once for the mount.
  useState(() => setWorkerUrl(styles.workerUrl))
  // The scheme the visitor chose on the site, which may not be the system's.
  const dark = useColorScheme().resolved === 'dark'
  const [open, setOpen] = useState<Pinned | null>(null)
  const pinned = items.filter((item): item is Pinned =>
    Boolean(item.coordinates),
  )

  return (
    <div className="aspect-4/3 w-full overflow-hidden rounded-lg sm:aspect-video">
      <Map
        attributionControl={{ compact: true }}
        initialViewState={getMapView(pinned)}
        locale={{
          'AttributionControl.ToggleAttribution': t('attribution'),
          'Map.Title': t('title'),
          'NavigationControl.ZoomIn': t('zoomIn'),
          'NavigationControl.ZoomOut': t('zoomOut'),
          'Popup.Close': t('close'),
        }}
        mapStyle={dark && styles.darkStyle ? styles.darkStyle : styles.style}
        scrollZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <NavigationControl showCompass={false} />
        {pinned.map((item) => (
          <Marker
            anchor="bottom"
            key={`${item.collection}:${item.id}`}
            latitude={item.coordinates.latitude}
            longitude={item.coordinates.longitude}
          >
            <button
              aria-label={item.title}
              className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-2 ring-background focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none"
              onClick={(event) => {
                event.stopPropagation()
                setOpen(item)
              }}
              type="button"
            >
              <DynamicIcon
                aria-hidden
                className="size-4"
                name={(item.kind?.icon ?? 'map-pin') as IconName}
              />
            </button>
          </Marker>
        ))}
        {open && (
          <Popup
            closeButton={false}
            latitude={open.coordinates.latitude}
            longitude={open.coordinates.longitude}
            offset={8}
            onClose={() => setOpen(null)}
          >
            <div className="flex max-w-56 flex-col gap-1 p-1 text-foreground">
              {open.href ? (
                <CMSLink appearance="inline" url={open.href}>
                  {open.title}
                </CMSLink>
              ) : (
                <span className="font-medium">{open.title}</span>
              )}
              {open.location && (
                <span className="text-sm text-muted-foreground">
                  {open.location}
                </span>
              )}
              {open.summary && (
                <span className="line-clamp-3 text-sm text-muted-foreground">
                  {open.summary}
                </span>
              )}
              <button
                className="self-start text-sm text-muted-foreground underline"
                onClick={() => setOpen(null)}
                type="button"
              >
                {t('close')}
              </button>
            </div>
          </Popup>
        )}
      </Map>
    </div>
  )
}
