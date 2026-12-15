import { cn } from 'cn'

/**
 * The few fields an avatar placeholder reads, so it needs no generated `User`
 * type.
 */
type IdenticonSubject = {
  email?: string | null
  familyName?: string | null
  givenName?: string | null
  id: number | string
  name?: string | null
}

/**
 * Returns a string's FNV-1a 32-bit hash, which spreads ids evenly across
 * the color wheel.
 */
const hashString = (seed: string): number => {
  let hash = 0x811c9dc5

  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }

  return hash >>> 0
}

/**
 * Returns the avatar's color from the stable id, not the name, so editing a
 * name never changes the color, only the letters.
 */
const colorFor = (subject: IdenticonSubject): string => {
  const hue = hashString(String(subject.id)) % 360

  // A fixed mid-dark tone keeps white initials legible in either theme.
  return `hsl(${hue} 55% 40%)`
}

/**
 * Returns the initials in the same fallback order as `setNameFromParts`:
 * given and family name, then a composed name, then the email; never empty.
 */
const initialsFor = (subject: IdenticonSubject): string => {
  const first = subject.givenName?.trim()
  const last = subject.familyName?.trim()

  if (first || last) {
    return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase()
  }

  const nameParts = subject.name?.trim().split(/\s+/).filter(Boolean) ?? []

  if (nameParts.length > 1) {
    return `${nameParts[0]?.[0] ?? ''}${nameParts[nameParts.length - 1]?.[0] ?? ''}`.toUpperCase()
  }
  if (nameParts.length === 1) {
    return nameParts[0]!.slice(0, 2).toUpperCase()
  }

  const emailLocalPart = subject.email?.split('@')[0]?.trim()
  if (emailLocalPart) return emailLocalPart.slice(0, 2).toUpperCase()

  return '?'
}

/**
 * The child of `AvatarFallback` for a user with no `image`: their initials
 * on a circle whose color follows their id.
 */
export const IdenticonAvatarFallback = ({
  className,
  subject,
}: {
  className?: string
  subject: IdenticonSubject
}) => (
  <div
    aria-hidden
    className={cn(
      'flex size-full items-center justify-center rounded-full font-medium text-white',
      className,
    )}
    style={{ backgroundColor: colorFor(subject) }}
  >
    {initialsFor(subject)}
  </div>
)
