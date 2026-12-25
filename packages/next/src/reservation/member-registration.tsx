'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'

import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { useRegistrations } from '@pravahaone/payload-reservation/client/react'

import { formatRegistrationStatus } from './format-registration-status'

type MemberRegistrationProps = {
  /** The account page with the event chosen. */
  accountHref: string
  /** Drawn for a member with no registration of the event that stands. */
  children: ReactNode
  eventId: number | string
  /** Drawn until the member's registrations are read; nothing by default. */
  loading?: ReactNode
  /**
   * The page of the member's registrations, where their ticket is;
   * `accountHref` without its query by default.
   */
  registrationsHref?: string
}

/**
 * What an event's page tells a member who holds a registration of it: that
 * they are registered, or the state the registration is in, with the way to
 * their ticket. A canceled registration counts as none, and so does an answer
 * that never came, so that a member can always register.
 */
export const MemberRegistration = ({
  userId,
  ...props
}: MemberRegistrationProps & { userId: number | string }) => {
  const {
    accountHref,
    children,
    eventId,
    loading = null,
    // With the event in the address, the page's form would choose it again.
    registrationsHref = accountHref.split('?')[0]!,
  } = props
  const t = useTranslations('reservation.event')
  const tRegistrations = useTranslations('reservation.registrations')
  const { isError, registrations } = useRegistrations(userId, useLocale())
  if (!registrations) return isError ? children : loading
  const standing = registrations.filter(
    ({ event, status }) =>
      status !== 'cancelled' && String(event?.id) === String(eventId),
  )
  const registration =
    standing.find(({ status }) => status === 'confirmed') ?? standing[0]
  if (!registration) return children
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span className="font-medium">
        {registration.status === 'confirmed'
          ? t('registered')
          : formatRegistrationStatus(registration.status, tRegistrations)}
      </span>
      <Link className="underline" href={registrationsHref}>
        {t('seeTicket')}
      </Link>
    </p>
  )
}

/**
 * Tells a member who is registered for an event so, on a page whose
 * registration has closed. Everyone else reads `children`, the page's own
 * line, and so does the member until their registrations are read.
 */
export const ClosedRegistration = ({
  children,
  ...props
}: Omit<MemberRegistrationProps, 'loading'>) => {
  const { user } = useCurrentUser()
  return user ? (
    <MemberRegistration {...props} loading={children} userId={user.id}>
      {children}
    </MemberRegistration>
  ) : (
    children
  )
}
