'use client'

import { useEffect } from 'react'
import { useAuth, useSession } from '@better-auth-ui/react'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { buildFinishJoiningPath } from '@pravahaone/payload-profile/lib'

/**
 * Sends a browser from a sign-in screen to the finish step while its
 * session is an account a provider made and its owner has not accepted the
 * terms. Such a session reaches no page that needs a member, and each of
 * those pages sends its visitor here to sign in; without this the visitor
 * would be asked to sign in while already holding the session.
 *
 * Read from the session the library's screens already hold (`useSession`),
 * so nothing more is fetched. The target goes with it as the library's
 * screens know it (`useAuth`): the page's `?redirectTo=`, or the default.
 */
export const UnfinishedJoiningRedirect = ({ locale }: { locale: string }) => {
  const auth = useAuth()
  const { data } = useSession(authClient)
  const unfinished = Boolean(
    (data?.user as undefined | { joinUnfinished?: boolean | null })
      ?.joinUnfinished,
  )

  useEffect(() => {
    if (!unfinished) return
    window.location.replace(buildFinishJoiningPath(locale, auth.redirectTo))
  }, [auth, locale, unfinished])

  return null
}
