// Turnstile, the platform's captcha, which a Pravaha site hands each
// plugin: Better Auth's options for profile's
// sign-up, and a `verify` for the endpoints the other plugins guard.

import { refuseCaptchaOffInProduction } from '../env/captcha'

const SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Cloudflare's documented siteverify response, narrowed to what is used. */
type SiteverifyResponse = {
  action?: string
  'error-codes'?: string[]
  hostname?: string
  success?: boolean
}

/** A verification's outcome: `skipped` where no secret is configured, `reason` where it refuses. */
export type CaptchaResult =
  | { ok: true; skipped: boolean }
  | { ok: false; reason: string }

// Cloudflare's test secrets (always passes, always fails, token spent). A token
// verified against one carries no action, so the action check stands down.
const TEST_SECRETS = [
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
]

/** Whether `secret` is one of Cloudflare's test secrets (`TEST_SECRETS`). */
export const isTestCaptchaSecret = (secret: string | undefined): boolean =>
  secret !== undefined && TEST_SECRETS.includes(secret)

/**
 * Verifies a Turnstile token, that its `action` is `expectedAction` and,
 * where `hostnames` are given, that it was minted on one of them: a token is
 * scoped to a site key, not a form or a site, so one minted on another page
 * is refused here. No secret skips the check, so local development needs no
 * Cloudflare account; the boot report warns once, not per request.
 */
export const verifyCaptcha = async (
  token: string | null | undefined,
  expectedAction: string,
  secret: string | undefined,
  hostnames?: readonly string[],
): Promise<CaptchaResult> => {
  if (!secret) return { ok: true, skipped: true }

  if (!token) return { ok: false, reason: 'missing-token' }

  let data: SiteverifyResponse

  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ response: token, secret }),
      // A hung siteverify call must not hold the request open.
      signal: AbortSignal.timeout(10_000),
    })

    data = (await response.json()) as SiteverifyResponse
  } catch {
    // Fails closed: an outage refuses every caller until it passes.
    return { ok: false, reason: 'verification-unavailable' }
  }

  if (!data.success) {
    // A token is single use, so a second submit with it fails as
    // `timeout-or-duplicate`; a caller resets the widget after each attempt.
    return {
      ok: false,
      reason: data['error-codes']?.join(',') || 'verification-failed',
    }
  }

  if (isTestCaptchaSecret(secret)) return { ok: true, skipped: false }
  if (data.action !== expectedAction) {
    return { ok: false, reason: 'action-mismatch' }
  }
  if (
    hostnames?.length &&
    !(data.hostname && hostnames.includes(data.hostname))
  ) {
    return { ok: false, reason: 'hostname-mismatch' }
  }

  return { ok: true, skipped: false }
}

/**
 * Turnstile on `secretKey` as each plugin takes it: `auth`, Better Auth's
 * captcha options for profile's sign-up, whose page mints its token as
 * `auth`; and `verify`, the check content, donation, reservation, store
 * and subscription run on the token a form sent. A token must name the host of
 * one of `origins`, the site's; a test secret's names neither an action
 * nor a host. Neither without a secret, so every form goes unchecked and
 * the boot report says so; a production build refuses that, and a test
 * secret, as `refuseCaptchaOffInProduction` says.
 */
export const turnstileCaptcha = ({
  origins,
  secretKey: given,
}: {
  origins: readonly string[]
  secretKey: string | undefined
}): {
  auth?: {
    allowedHostnames?: string[]
    expectedAction?: string
    provider: 'cloudflare-turnstile'
    secretKey: string
  }
  verify?: (token: null | string, action: string) => Promise<CaptchaResult>
} => {
  const secretKey = given?.trim()
  refuseCaptchaOffInProduction(
    origins,
    secretKey,
    isTestCaptchaSecret(secretKey),
  )
  if (!secretKey) return {}
  const allowedHostnames = origins.map((origin) => new URL(origin).hostname)
  return {
    auth: {
      provider: 'cloudflare-turnstile',
      secretKey,
      ...(isTestCaptchaSecret(secretKey)
        ? {}
        : { allowedHostnames, expectedAction: 'auth' }),
    },
    verify: (token, action) =>
      verifyCaptcha(token, action, secretKey, allowedHostnames),
  }
}
