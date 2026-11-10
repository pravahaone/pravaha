import { cn } from 'cn'

import { formatPhoneDisplay } from '../lib/format-phone-display'

type Phone = {
  id?: null | string
  label?: null | string
  number?: null | string
}

type Props = {
  className?: string
  phones?: null | Phone[]
}

/**
 * `tel:` links for a `phones` array of numbers, for any read-only listing
 * of several numbers (a main line, a direct line, an after-hours number).
 * A plain server component with no interactivity, unlike the account page's
 * self-service phone editor: it only turns stored E.164 numbers into links a
 * visitor can tap to call.
 *
 * No platform sniffing. `tel:` is one URI scheme every phone OS resolves the
 * same way, so there is no second convention to choose between and no reason
 * to become a client component.
 */
export function PhoneLinks({ className, phones }: Props) {
  const validPhones = (phones || []).filter(
    (phone): phone is Phone & { number: string } => Boolean(phone.number),
  )

  if (validPhones.length === 0) return null

  return (
    <ul className={cn('flex flex-col gap-1', className)}>
      {validPhones.map((phone, index) => (
        <li key={phone.id ?? `${phone.number}-${index}`}>
          <a
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            href={`tel:${phone.number}`}
          >
            {phone.label ? `${phone.label}: ` : ''}
            {formatPhoneDisplay(phone.number)}
          </a>
        </li>
      ))}
    </ul>
  )
}
