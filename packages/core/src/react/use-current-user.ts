'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchJson } from '@pravahaone/shared'

import { useHydrated } from './use-hydrated'

/** What the users base guarantees on every account; a module reads its own fields through the type parameter. */
export type BaseUser = {
  id: number | string
  email: string
  name?: string | null
  preferredLocale?: string | null
  /** What this person may do now, per `/api/users/me`: it decides what to show, never what is allowed. */
  capabilities?: string[] | null
  grants?: { role?: null | string; until?: null | string }[] | null
  theme?: string | null
  timezone?: string | null
  /** The zone the member's device last reported (`DeviceTimezonePrompt` in the profile module keeps it). */
  deviceTimezone?: string | null
}

/** The key the signed-in user's document is cached under; a write that changes the document invalidates it. */
export const CURRENT_USER_KEY = ['/users/me'] as const

// A refusal reads as signed out, so the header still paints; a network failure
// throws, and the query retries it.
const fetchCurrentUser = async (): Promise<BaseUser | null> =>
  (await fetchJson<{ user?: BaseUser | null }>('/users/me'))?.user ?? null

/**
 * The signed-in user's Payload document (`/api/users/me`, under the collection's
 * access), not Better Auth's session user, which lacks its fields. Read in the
 * browser so pages stay static, by one query every caller shares: `refresh()`
 * from any reaches all. Loading until hydrated: a section hydrating after the
 * header read the user must render what the server did, or React refuses it.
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

/** Whether the signed-in person has `capability`, for what to show; the server asks `hasCapability` again on the act. */
export const hasListedCapability = (
  // `unknown`, as `hasCapability` takes it: a generated `User` has no `capabilities`,
  // which are added to the response and stored nowhere.
  user: unknown,
  capability: string,
): boolean => {
  const list = (user as null | Pick<BaseUser, 'capabilities'> | undefined)
    ?.capabilities
  return Array.isArray(list) && list.includes(capability)
}
