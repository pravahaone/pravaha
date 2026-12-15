import { cn } from 'cn'

import type { AddressBlock as AddressBlockProps } from '@/payload-types'

import {
  buildAppleMapsUrl,
  buildGoogleMapsUrl,
  buildOpenStreetMapUrl,
} from '@pravahaone/core/lib'
import { PostalAddress } from '@pravahaone/core/react'

import { Directions } from './directions'

type Props = {
  className?: string
} & AddressBlockProps

/**
 * One or two addresses embedded in rich text, each with its directions
 * link. A plain server component: rich text is also rendered from client
 * trees, so nothing here may read request headers.
 */
export function AddressBlockComponent({ className, addresses }: Props) {
  if (!addresses || addresses.length === 0) return null

  return (
    <div className={cn('grid gap-8 sm:grid-cols-2', className)}>
      {addresses.map((address) => (
        <div key={address.id ?? address.label} className="space-y-2">
          <h4 className="font-medium">{address.label}</h4>
          <PostalAddress address={address} />
          <Directions
            appleUrl={buildAppleMapsUrl(address)}
            googleUrl={buildGoogleMapsUrl(address)}
            openStreetMapUrl={buildOpenStreetMapUrl(address)}
          />
        </div>
      ))}
    </div>
  )
}
