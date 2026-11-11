'use client'

import { useEffect } from 'react'
import { authMutationKeys } from '@better-auth-ui/core'
import { matchMutation, useQueryClient } from '@tanstack/react-query'

import { CURRENT_USER_KEY } from '@pravahaone/core/react'

/**
 * A component that reads the user's document again after the library
 * changes the account.
 *
 * The library's cards read Better Auth's session; everything else reads the
 * user's Payload document (`useCurrentUser`), which carries what the
 * session does not (capabilities, the terms accepted, the checklist's
 * facts). Every Better Auth mutation the library runs is keyed under
 * `authMutationKeys.all`; one that succeeds invalidates the document, so
 * the checklist, the avatar and the site's own cards follow at once.
 */
export const CurrentUserSync = () => {
  const queryClient = useQueryClient()

  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (
          event.type === 'updated' &&
          event.action.type === 'success' &&
          matchMutation({ mutationKey: authMutationKeys.all }, event.mutation)
        ) {
          void queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY })
        }
      }),
    [queryClient],
  )

  return null
}
