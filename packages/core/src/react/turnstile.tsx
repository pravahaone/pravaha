'use client'

import { useRef } from 'react'
import { useParams } from 'next/navigation'
import { Turnstile as TurnstileWidget } from '@marsidev/react-turnstile'
import type { TurnstileInstance } from '@marsidev/react-turnstile'

import { useSite } from '@pravahaone/payload-content/client/react'
import { findSupportedLocale } from '@pravahaone/shared'
import { useColorScheme } from '@pravahaone/theme/react'

// Read here, not through an environment reader: a `NEXT_PUBLIC_*` value is
// inlined by Next at build.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

/**
 * Whether the site key is set, so a token is required before submitting. The
 * server enforces on `TURNSTILE_SECRET_KEY` alone: set both keys or neither.
 */
export const turnstileEnabled = Boolean(SITE_KEY)

/**
 * The languages Turnstile supports, read on 24 December 2026.
 *
 * @see https://developers.cloudflare.com/turnstile/reference/supported-languages/
 */
const LANGUAGES = [
  'ar',
  'bg',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'fa',
  'fi',
  'fr',
  'he',
  'hi',
  'hr',
  'hu',
  'id',
  'it',
  'ja',
  'ko',
  'lt',
  'ms',
  'nb',
  'nl',
  'pl',
  'pt',
  'ro',
  'ru',
  'sk',
  'sl',
  'sr',
  'sv',
  'sw',
  'th',
  'tl',
  'tlh',
  'tr',
  'uk',
  'vi',
  'zh',
  'zh-tw',
] as const

/**
 * Cloudflare Turnstile over `@marsidev/react-turnstile`. A token is single use
 * and expires in minutes: reset after every submit through `onReady`, or the
 * form works once. No site CSS reaches the iframe, so the theme is the site's
 * resolved scheme, keyed since a rendered widget does not re-theme. It speaks
 * the page's language where Cloudflare has it, else the site's default one,
 * else the browser's, as it does outside the site's providers.
 */
export const Turnstile = ({
  action = 'auth',
  onToken,
  onReady,
}: {
  /** The action; it must match the server's `expectedAction`. */
  action?: string
  onToken: (token: string | null) => void
  onReady?: (reset: () => void) => void
}) => {
  const ref = useRef<TurnstileInstance | undefined>(undefined)
  const { resolved } = useColorScheme()
  // The route's, as the site's links read it: next-intl's `useLocale` throws where
  // a site renders this outside its provider.
  const locale = useParams<{ locale?: string }>()?.locale
  const { defaultLocale } = useSite()

  if (!SITE_KEY) {
    // No message: without the site key the server is normally not enforcing
    // either, so the form works and a warning would only confuse the visitor.
    return null
  }

  return (
    <TurnstileWidget
      key={resolved}
      siteKey={SITE_KEY}
      options={{
        action,
        appearance: 'interaction-only',
        language: locale
          ? findSupportedLocale(LANGUAGES, locale, defaultLocale)
          : undefined,
        size: 'flexible',
        theme: resolved,
      }}
      onSuccess={(token) => onToken(token)}
      // An errored or expired token is cleared: it would fail far from captcha.
      onError={() => onToken(null)}
      onExpire={() => onToken(null)}
      onWidgetLoad={() => {
        onReady?.(() => {
          onToken(null)
          ref.current?.reset()
        })
      }}
      ref={ref}
    />
  )
}
