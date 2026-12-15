'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { getBrowserZone, readStored, writeStored } from '@pravahaone/core/api'
import {
  CURRENT_USER_KEY,
  isSameTimezone,
  useCurrentUser,
  useHydrated,
} from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import { AUTO_TIMEZONE } from '@pravahaone/payload-profile/lib'
import { toast } from '@pravahaone/ui/components/feedback/toast-region'

/** Returns the key of this browser's answer for one pair of zones. */
const keptKey = (account: string, device: string) =>
  `pravaha:device-zone:kept:${account}|${device}`

/** Marks that this browser session has been offered the device's zone. */
const OFFERED = 'pravaha:device-zone:offered'

/** Returns a zone as a person names it: its place, `Asia/Tokyo` as "Tokyo". */
const getPlace = (zone: string) =>
  // ui-string: an IANA zone id is an identifier, the same in every language
  (zone.split('/').at(-1) ?? zone).replaceAll('_', ' ')

/**
 * The device's zone, for a signed-in member. The account keeps the zone
 * the device last reported (`deviceTimezone`), which mail uses while the
 * member's own is auto-detect. A member who set a zone the device
 * disagrees with is offered the device's once a session: use it, or keep
 * theirs, which this browser remembers for that pair. Nothing is offered
 * on the paths in `quiet` (a checkout), or where the two zones show the
 * same time.
 */
export const DeviceTimezonePrompt = ({
  quiet = [],
}: {
  quiet?: readonly string[]
}) => {
  const t = useTranslations('profile.zone')
  const hydrated = useHydrated()
  const { user } = useCurrentUser()
  const pathname = usePathname() || '/'
  const queryClient = useQueryClient()
  const reported = useRef(false)
  const device = hydrated ? getBrowserZone() : null

  useEffect(() => {
    if (!user || !device || reported.current) return
    // Stored as the server's runtime spells it, which may be an older name
    // for the browser's zone: the same zone is not reported again.
    if (user.deviceTimezone && isSameTimezone(user.deviceTimezone, device))
      return
    reported.current = true
    // Nothing on the page shows it, so the account read is left as it is:
    // reading it again would reset a form being filled in.
    // One that fails, offline say, is sent again on the next visit.
    saveAccount(user.id, { deviceTimezone: device }).catch(() => undefined)
  }, [device, user])

  const account = user?.timezone
  const isQuiet = quiet.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )
  useEffect(() => {
    if (!user || !device || !account || account === AUTO_TIMEZONE) return
    if (isQuiet || isSameTimezone(account, device)) return
    // A browser that keeps nothing is asked again; nothing else changes.
    if (readStored('local', keptKey(account, device)) !== null) return
    if (readStored('session', OFFERED) !== null) return
    writeStored('session', OFFERED, '1')

    const adopt = async () => {
      // A request that never arrives fails the same way as a refusal.
      const saved = await saveAccount(user.id, { timezone: device }).catch(
        () => null,
      )
      if (saved?.ok) {
        await queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY })
      } else {
        toast.error(t('failed'))
      }
    }
    toast(t('title'), {
      action: {
        label: t('use', { device: getPlace(device) }),
        onClick: () => void adopt(),
      },
      cancel: {
        label: t('keep', { account: getPlace(account) }),
        onClick: () => writeStored('local', keptKey(account, device), '1'),
      },
      description: t('description', {
        account: getPlace(account),
        device: getPlace(device),
      }),
      // A question waits for its answer, or for its close button.
      duration: Number.POSITIVE_INFINITY,
      id: 'device-zone',
    })
  }, [account, device, isQuiet, queryClient, t, user])

  return null
}
