'use client'

import { useEffect } from 'react'

import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import type { User } from '@pravahaone/payload-profile/types'
import { isColorSchemeChoice, useColorScheme } from '@pravahaone/theme/react'

/**
 * A component that applies a signed-in member's saved color scheme once per
 * browser tab per sign-in. Once, not on every render: the saved value is
 * the starting point for a session, and a later change in the header must
 * not be undone a moment after it is made. A member who saved nothing keeps
 * whatever the provider resolved from the browser.
 */
export const ColorSchemeSync = () => {
  // `theme` is a field the platform adds to the profile plugin's users.
  const user: (User & { theme?: string | null }) | null = useCurrentUser().user
  const { setChoice } = useColorScheme()

  useEffect(() => {
    if (!user) return

    const marker = `themeSynced:${user.id}`

    let alreadyChecked = false
    try {
      alreadyChecked = sessionStorage.getItem(marker) === '1'
    } catch {
      // Treated as not yet checked.
    }
    if (alreadyChecked) return

    if (isColorSchemeChoice(user.theme)) setChoice(user.theme)

    try {
      sessionStorage.setItem(marker, '1')
    } catch {
      // Nothing persisted, nothing broken.
    }
  }, [user, setChoice])

  return null
}
