'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchJson } from '@pravahaone/shared'

import { useHydrated } from './use-hydrated'

/** The fields every account has; a module adds its own by type parameter. */
export type BaseUser = {
  id: number | string
  email: string
  name?: string | null
  preferredLocale?: string | null
  /** What this person may do now: for what to show, never what is allowed. */
  capabilities?: string[] | null
  grants?: { role?: null | string; until?: null | string }[] | null
  theme?: string | null
  timezone?: string | null
  /** The zone the member's device last reported. */
  deviceTimezone?: string | null
}

/** The signed-in user's cache key; a write that changes them invalidates it. */
export const CURRENT_USER_KEY = ['/users/me'] as const

// A refusal reads as signed out, so the header still paints; a network failure
// throws, and the query retries it.
const fetchCurrentUser = async (): Promise<BaseUser | null> =>
  (await fetchJson<{ user?: BaseUser | null }>('/users/me'))?.user ?? null

/**
 * Returns the signed-in user's Payload document (`/api/users/me`), read in
 * the browser by one shared query so pages stay static; `refresh()` from any
 * caller reaches all. Loading until hydrated, so a section renders what the
 * server did.
 */
export const useCurrentUser = <TUser extends BaseUser = BaseUser>() => {
  const queryClient = useQueryClient()
  const hydrated = useHydrated()
  const { data, isPending } = useQuery({
    queryFn: fetchCurrentUser,
    queryKey: CURRENT_USER_KEY,
  })
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY })

  return hydrated
    ? { isLoading: isPending, refresh, user: (data ?? null) as null | TUser }
    : { isLoading: true, refresh, user: null }
}

/** Returns whether the signed-in person has `capability`, for what to show. */
export const hasListedCapability = (
  // `unknown`, as `hasCapability` takes it: a generated `User` has no
  // `capabilities`, which are added to the response and stored nowhere.
  user: unknown,
  capability: string,
): boolean => {
  const list = (user as null | Pick<BaseUser, 'capabilities'> | undefined)
    ?.capabilities
  return Array.isArray(list) && list.includes(capability)
}
