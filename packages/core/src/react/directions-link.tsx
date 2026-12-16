'use client'

import { cn } from 'cn'
import { MapPin } from 'lucide-react'

import { buttonVariants } from '@pravahaone/ui/components/ui/button'

type Props = {
  appleUrl?: string
  googleUrl?: string
  openStreetMapUrl?: string
  /**
   * The link's text, already in the visitor's language; core ships no messages
   * of its own.
   */
  label: string
}

/**
 * Returns whether the visitor's device prefers Apple Maps, read on the
 * client from the user agent so the server components that render addresses
 * stay free of request headers and safe to reach from a client tree.
 */
function prefersAppleMaps(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent)
}

/**
 * A "Get Directions" link for an address
 * (`@pravahaone/payload-fields/address`), with an OpenStreetMap link beside it.
 * The button's href is the Google Maps link, reachable from any device; on an
 * Apple device with both links available the click opens Apple Maps instead. It
 * renders nothing when the row yields no link at all.
 */
export function DirectionsLink({
  appleUrl,
  googleUrl,
  label,
  openStreetMapUrl,
}: Props) {
  const fallbackUrl = googleUrl || appleUrl || openStreetMapUrl
  if (!fallbackUrl) return null

  const button = (
    <a
      href={fallbackUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        if (appleUrl && googleUrl && prefersAppleMaps()) {
          event.preventDefault()
          window.open(appleUrl, '_blank', 'noopener,noreferrer')
        }
      }}
      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
    >
      <MapPin aria-hidden className="size-4" />
      {label}
    </a>
  )
  if (!openStreetMapUrl || openStreetMapUrl === fallbackUrl) return button

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {button}
      <a
        href={openStreetMapUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ variant: 'link', size: 'sm' }))}
      >
        {/* ui-string: the map's own name, which no language translates */}
        OpenStreetMap
      </a>
    </span>
  )
}
