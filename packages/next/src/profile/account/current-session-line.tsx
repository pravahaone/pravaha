'use client'

import { useSession } from '@better-auth-ui/react'
import { Clock } from 'lucide-react'
import { useTimeZone, useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import { useReaderZone } from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import { authClient } from '@pravahaone/payload-profile/auth/client'

/**
 * When and from where this session signed in, under the sessions card: the
 * time and address the library's card does not show (it names the device).
 *
 * Read from the session the library already holds (`useSession`, the same
 * query its card uses), so nothing is fetched or stored for it. `createdAt`
 * is stamped once at sign-in and never moved by a refresh; `ipAddress` is
 * Better Auth's record of the request that made the session, and is left
 * out when it has none.
 */
export const CurrentSessionLine = () => {
  const t = useTranslations('profile.security.currentSession')
  const format = useSiteFormatter()
  const { data } = useSession(authClient)
  const zone = useReaderZone(useTimeZone())
  const session = data?.session

  if (!session) return null

  // The member's own act, on the member's clock, its zone named.
  const when = format.dateTime(
    new Date(session.createdAt),
    buildDateTimeFormatOptions(
      { dateStyle: 'medium', timeStyle: 'short' },
      zone,
    ),
  )

  return (
    <p
      className="flex items-center gap-2 text-sm text-muted-foreground"
      id="account-current-session"
    >
      <Clock aria-hidden className="size-4 shrink-0" />
      <span>
        {t('signedIn', { when })}
        {session.ipAddress ? ` · ${session.ipAddress}` : ''}
      </span>
    </p>
  )
}
