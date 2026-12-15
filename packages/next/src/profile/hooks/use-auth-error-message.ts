'use client'

import { useCallback } from 'react'
import { useTranslations } from 'next-intl'

import {
  formatAuthErrorMessage,
  type AuthClientError,
} from '@pravahaone/payload-profile/lib'

/**
 * Returns a function that words what an auth client call refused, in the
 * visitor's language: `(error, fallback) => string`. `fallback` is the
 * caller's own failure sentence, shown when the code has no message.
 */
export const useAuthErrorMessage = () => {
  const t = useTranslations('profile.authErrors')

  return useCallback(
    (error: AuthClientError, fallback: string) =>
      formatAuthErrorMessage(
        error,
        fallback,
        (key) => t(key as Parameters<typeof t>[0]),
        (key) => t.has(key as Parameters<typeof t.has>[0]),
      ),
    [t],
  )
}
