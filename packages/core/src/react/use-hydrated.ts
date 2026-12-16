'use client'

import { useSyncExternalStore } from 'react'

const noSubscription = () => () => {}

/**
 * Returns whether the page has hydrated: `false` on the server and while React
 * takes over the server's HTML, `true` after. A button rendered on the
 * server can be clicked before its handler is attached, and that click is
 * lost; a page whose button acts once (a confirmation link) keeps it
 * disabled until this is `true`.
 */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  )
