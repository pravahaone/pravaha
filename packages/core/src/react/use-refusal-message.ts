'use client'

import { useCallback } from 'react'
import { useTranslations } from 'next-intl'

import { refusalMessage } from '@pravahaone/shared'

/**
 * Words what a request to this site's API refused, in the visitor's
 * language: `(body, fallback) => string`, where `body` is the parsed
 * response and `fallback` the caller's own failure sentence. The server's
 * sentence is never shown (`refusalMessage` has the rule); `sentences` maps
 * the field validators' sentences the caller's requests can meet to the
 * message keys that word them.
 */
export const useRefusalMessage = (
  sentences?: Readonly<Record<string, string>>,
) => {
  const t = useTranslations()

  return useCallback(
    (body: unknown, fallback: string) =>
      refusalMessage({ body, fallback, sentences, t }),
    [sentences, t],
  )
}
