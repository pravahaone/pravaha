import { cn } from 'cn'

import {
  formatPostalAddressLines,
  type PostalAddressRow,
} from '../lib/address-maps'

type Props = {
  address: PostalAddressRow
  className?: string
}

/**
 * An address (`@pravahaone/payload-fields/address`) as a printed address, a
 * line at a time in the order its country prints them
 * (`formatPostalAddressLines`). Nothing when the row has neither a street nor a
 * locality. A plain server component; the directions link beside it is the
 * client part.
 */
export function PostalAddress({ address, className }: Props) {
  if (!address.streetAddress && !address.locality) return null

  return (
    <address
      className={cn('text-sm text-muted-foreground not-italic', className)}
    >
      {formatPostalAddressLines(address).map((line) => (
        <div key={line}>{line}</div>
      ))}
    </address>
  )
}
