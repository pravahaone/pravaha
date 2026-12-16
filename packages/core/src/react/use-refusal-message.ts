'use client'

import { useCallback } from 'react'
import { useTranslations } from 'next-intl'

import { formatRefusalMessage } from '@pravahaone/shared'

/**
 * Returns a function that words what a request to this site's API refused, in
 * the visitor's language: `(body, fallback) => string`, where `body` is the
 * parsed response and `fallback` the caller's own failure sentence. The
 * server's sentence is never shown (`formatRefusalMessage` has the rule);
 * `sentences` maps the field validators' sentences the caller's requests can
 * meet to the message keys that word them.
 */
export const useRefusalMessage = (
  sentences?: Readonly<Record<string, string>>,
) => {
  const t = useTranslations()

  return useCallback(
    (body: unknown, fallback: string) =>
      formatRefusalMessage({ body, fallback, sentences, t }),
    [sentences, t],
  )
}
