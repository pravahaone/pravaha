import { afterEach, describe, expect, it, vi } from 'vitest'

import type { EmailAdapter } from 'payload'

import type { ConfigDomain } from '@pravahaone/core/env'
import { describeConfig } from '@pravahaone/core/env'
import { pravahaRegistry } from '@pravahaone/core/plugin'
import { profileOptions } from '@pravahaone/payload-profile/options'
import { subscriptionOptions } from '@pravahaone/payload-subscription/options'

/**
 * One environment, read twice: by `payload.config.ts`, inline, into each
 * plugin's options, and by the boot report's describers. What the report
 * says a variable was read as is what the plugin was given, so a variable
 * renamed in one and not the other, or parsed apart, fails here.
 */
const VARIABLES = [
  'EMAIL_ADAPTER',
  'RESEND_API_KEY',
  'AUTH_DEFAULT_POST_LOGIN_PATH',
  'AUTH_DEFAULT_TIMEZONE',
  'AUTH_REQUIRE_FIRST_NAME',
  'AUTH_IP_ADDRESS_HEADERS',
  'AUTH_TRUSTED_PROXIES',
  'FIELD_ENCRYPTION_KEYS',
  'APPLE_CLIENT_ID',
  'APPLE_CLIENT_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'ACCOUNT_RECOVERY_WINDOW_DAYS',
  'EMAIL_REPLY_TO',
  'RESEND_WEBHOOK_SECRET',
]

const valueOf = (domains: ConfigDomain[], name: string, domain?: string) => {
  const entry = domains
    .filter((candidate) => !domain || candidate.domain === domain)
    .flatMap((candidate) => candidate.entries)
    .find((candidate) => candidate.name === name)
  if (!entry) throw new Error(`the report has no ${name}`)
  return entry.value
}

/** The options, the delivery adapters and the report, for `env` alone among the variables. */
const readWith = async (env: Record<string, string>) => {
  for (const name of VARIABLES) vi.stubEnv(name, env[name])
  vi.resetModules()
  const config = await (await import('@/payload.config')).default
  return {
    delivery: await import('@/adapters/delivery'),
    newsletter: subscriptionOptions(config),
    options: profileOptions(config),
    report: describeConfig(pravahaRegistry(config).describers),
  }
}

const expectAgreement = async (env: Record<string, string>) => {
  const { delivery, newsletter, options, report } = await readWith(env)
  const email = delivery.emailAdapter as EmailAdapter | undefined
  // Resend's adapter calls itself `resend-rest`.
  expect(email?.({ payload: undefined as never }).name).toBe(
    valueOf(report, 'adapter', 'email') === 'resend'
      ? 'resend-rest'
      : undefined,
  )
  const { auth, crypto, recovery, signup, social } = options
  expect(String(recovery.windowDays)).toBe(
    valueOf(report, 'recovery window (days)'),
  )
  expect(newsletter.replyTo || "(the sender's address)").toBe(
    valueOf(report, 'reply-to'),
  )
  expect(
    newsletter.webhook.secret
      ? 'set'
      : '(unset: the webhook answers 500, and Resend retries)',
  ).toBe(valueOf(report, 'delivery-event secret'))
  expect(String(signup.requireFirstName)).toBe(
    valueOf(report, 'require first name on signup'),
  )
  expect(signup.defaultTimezone ?? '(none)').toBe(
    valueOf(report, 'default timezone'),
  )
  expect(signup.defaultPostLoginPath || '(locale home page)').toBe(
    valueOf(report, 'default post-login path'),
  )
  expect(auth.ipAddress.ipAddressHeaders?.join(', ') ?? 'x-forwarded-for').toBe(
    valueOf(report, 'address headers'),
  )
  expect(auth.ipAddress.trustedProxies?.join(', ') ?? '(none)').toBe(
    valueOf(report, 'trusted proxies'),
  )
  expect(String(crypto.encryptionKeys.length)).toBe(
    valueOf(report, 'encryption keys'),
  )
  expect(social.google ? 'on' : 'off').toBe(
    valueOf(report, 'sign in with Google'),
  )
  expect(social.apple ? 'on' : 'off').toBe(
    valueOf(report, 'sign in with Apple'),
  )
  return options
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('the environment, as the plugins and the report read it', () => {
  // One build of the config, which is slow: values set, and values blank,
  // mistyped or leaving the site, side by side.
  it('agrees on each value set, and on the default where one is unusable', async () => {
    const { crypto, signup, social } = await expectAgreement({
      EMAIL_ADAPTER: 'mailgun',
      RESEND_API_KEY: 're_test_0',
      AUTH_DEFAULT_POST_LOGIN_PATH: '//evil.example',
      AUTH_DEFAULT_TIMEZONE: 'America/Chicago',
      AUTH_REQUIRE_FIRST_NAME: 'ture',
      AUTH_IP_ADDRESS_HEADERS: ' cf-connecting-ip, ',
      AUTH_TRUSTED_PROXIES: '10.0.0.0/8',
      FIELD_ENCRYPTION_KEYS: ` ${'A'.repeat(44)}, ,${'B'.repeat(44)} `,
      APPLE_CLIENT_ID: 'apple-id',
      GOOGLE_CLIENT_ID: 'google-id',
      GOOGLE_CLIENT_SECRET: 'google-secret',
      ACCOUNT_RECOVERY_WINDOW_DAYS: '-1',
      EMAIL_REPLY_TO: ' replies@example.org ',
      RESEND_WEBHOOK_SECRET: 'whsec_test',
    })
    expect(signup).toMatchObject({
      defaultPostLoginPath: '',
      defaultTimezone: 'America/Chicago',
      requireFirstName: false,
    })
    expect(crypto.encryptionKeys).toHaveLength(2)
    expect(Object.keys(social)).toEqual(['google'])
  }, 120_000)
})
