'use client'

import { useRef } from 'react'
import { Turnstile as TurnstileWidget } from '@marsidev/react-turnstile'
import type { TurnstileInstance } from '@marsidev/react-turnstile'

import { useColorScheme } from '@pravahaone/theme/react'

// Rule 5's exception: a `NEXT_PUBLIC_*` value, inlined by Next at build.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

/**
 * Whether the site key is set, so a token is required before submitting. The
 * server enforces on `TURNSTILE_SECRET_KEY` alone: set both keys or neither.
 */
export const turnstileEnabled = Boolean(SITE_KEY)

/**
 * Cloudflare Turnstile over `@marsidev/react-turnstile`; this component is the
 * seam, so another provider changes it, not every call site. A token is single
 * use and expires in minutes: reset after every submit through `onReady`, or
 * the form works once. No site CSS reaches the iframe, so `interaction-only`
 * shows it only when Cloudflare needs the visitor, `flexible` fills the form's
 * width, and the theme is the site's resolved scheme (`auto` follows the OS,
 * not the site's switch), keyed since a rendered widget does not re-theme.
 */
export const Turnstile = ({
  action = 'auth',
  onToken,
  onReady,
}: {
  /** Matches the server's `expectedAction`, or the token is refused as a cross-context replay. */
  action?: string
  onToken: (token: string | null) => void
  onReady?: (reset: () => void) => void
}) => {
  const ref = useRef<TurnstileInstance | undefined>(undefined)
  const { resolved } = useColorScheme()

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
