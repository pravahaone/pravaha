import { afterEach, describe, expect, it, vi } from 'vitest'

import { getMessagingOptions } from '@pravahaone/payload-messaging'

/**
 * A site that sends mailings needs a bulk mailer. This site installs the
 * subscription module, so its production build is refused without one, and
 * no issue is taken and then fails for want of a mailer.
 */
const VARIABLES = [
  'BULK_EMAIL_ADAPTER',
  'BULK_EMAIL_RESEND_API_KEY',
  'EMAIL_ADAPTER',
  'EMAIL_SINK_DIR',
  'RESEND_API_KEY',
  // What else a production build refuses, or reads the site's address from.
  'SMS_PROVIDER',
  'TURNSTILE_SECRET_KEY',
  'VERCEL_ENV',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'VERCEL_URL',
]

/** The site's config in a production build at `serverUrl`, for `env` alone. */
const buildWith = async (serverUrl: string, env: Record<string, string>) => {
  for (const name of VARIABLES) vi.stubEnv(name, env[name])
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('ALLOW_NO_CAPTCHA', 'true')
  vi.stubEnv('NEXT_PUBLIC_SERVER_URL', serverUrl)
  vi.resetModules()
  return (await import('@/payload.config')).default
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('a production build of a site that sends mailings', () => {
  it('is refused without a bulk mailer, also where Resend sends the other mail', async () => {
    await expect(buildWith('https://site.example', {})).rejects.toThrow(
      'BULK_EMAIL_RESEND_API_KEY',
    )
    await expect(
      buildWith('https://site.example', { RESEND_API_KEY: 're_1' }),
    ).rejects.toThrow(
      "BULK_EMAIL_RESEND_API_KEY (the messaging plugin's mail.bulk) is unset in a production build whose serverURL (https://site.example) is not localhost, and the subscription module sends mailings, so no newsletter issue could be sent. Set it; it may hold the same key as RESEND_API_KEY.",
    )
  })

  it('starts with one, and on localhost without one', async () => {
    const config = await buildWith('https://site.example', {
      BULK_EMAIL_RESEND_API_KEY: 're_bulk',
    })
    expect(getMessagingOptions(config).mail.bulk?.name).toBe('resend')
    const local = await buildWith('http://localhost:3000', {})
    expect(getMessagingOptions(local).mail.bulk).toBeUndefined()
  })
})
