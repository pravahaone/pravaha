'use client'

import { cn } from 'cn'
import { MapPin } from 'lucide-react'

import { buttonVariants } from '@pravahaone/ui/components/ui/button'

type Props = {
  appleUrl?: string
  googleUrl?: string
  /** The link's text, already in the visitor's language; core ships no messages of its own. */
  label: string
}

/**
 * The visitor's own maps app is chosen on the client from the user agent,
 * so the server components that render addresses stay free of request
 * headers and safe to reach from a client tree.
 */
function prefersAppleMaps(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent)
}

/**
 * "Get Directions" for an address (`@pravahaone/payload-fields/address`). The rendered href is the
 * Google Maps link, reachable from any device; on an Apple device with both
 * links available the click opens Apple Maps instead. Nothing when the row
 * yields no link at all.
 */
export function DirectionsLink({ appleUrl, googleUrl, label }: Props) {
  const fallbackUrl = googleUrl || appleUrl
  if (!fallbackUrl) return null

  return (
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
}
