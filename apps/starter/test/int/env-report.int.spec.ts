import { afterEach, describe, expect, it, vi } from 'vitest'

import type { EmailAdapter } from 'payload'

import type { ConfigDomain } from '@pravahaone/core/env'
import { describeConfig } from '@pravahaone/core/env'
import { requirePravahaRegistry } from '@pravahaone/core/plugin'
import { getConfiguredSocialProviders } from '@pravahaone/payload-profile/auth'
import { getProfileOptions } from '@pravahaone/payload-profile/options'
import { getSubscriptionOptions } from '@pravahaone/payload-subscription/options'

/**
 * One environment, read twice: by `payload.config.ts`, inline, into each
 * plugin's options, and by the boot report's describers. What the report
 * says a variable was read as is what the plugin was given, so a variable
 * renamed in one and not the other, or parsed apart, fails here.
 */
const VARIABLES = [
  'BULK_EMAIL_ADAPTER',
  'BULK_EMAIL_RESEND_API_KEY',
  'EMAIL_ADAPTER',
  'EMAIL_SINK_DIR',
  'RESEND_API_KEY',
  'AUTH_DEFAULT_POST_LOGIN_PATH',
  'AUTH_DEFAULT_TIMEZONE',
  'AUTH_REQUIRE_FIRST_NAME',
  'AUTH_IP_ADDRESS_HEADERS',
  'AUTH_TRUSTED_PROXIES',
  'FIELD_ENCRYPTION_KEYS',
  'APPLE_CLIENT_ID',
  'APPLE_CLIENT_SECRET',
  'APPLE_RELAY_REGISTERED',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'ACCOUNT_RECOVERY_WINDOW_DAYS',
  'EMAIL_REPLY_TO',
  'RESEND_WEBHOOK_SECRET',
]

const getFieldValue = (
  domains: ConfigDomain[],
  name: string,
  domain?: string,
) => {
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
    config,
    delivery: await import('@/adapters/delivery'),
    newsletter: getSubscriptionOptions(config),
    options: getProfileOptions(config),
    report: describeConfig(requirePravahaRegistry(config).describers),
  }
}

const expectAgreement = async (env: Record<string, string>) => {
  const { delivery, newsletter, options, report } = await readWith(env)
  const email = delivery.emailAdapter as EmailAdapter | undefined
  // Resend's adapter calls itself `resend-rest`.
  expect(email?.({ payload: undefined as never }).name).toBe(
    getFieldValue(report, 'adapter', 'email') === 'resend'
      ? 'resend-rest'
      : undefined,
  )
  // The bulk mailer is its own key's, whatever the adapter is.
  expect(delivery.bulkMailer?.name ?? '(none: mailings cannot be sent)').toBe(
    getFieldValue(report, 'bulk mailer', 'email'),
  )
  const { auth, crypto, recovery, signup, social } = options
  expect(String(recovery.windowDays)).toBe(
    getFieldValue(report, 'recovery window (days)'),
  )
  expect(newsletter.replyTo || "(the sender's address)").toBe(
    getFieldValue(report, 'reply-to'),
  )
  expect(
    newsletter.webhook.secret
      ? 'set'
      : '(unset: the webhook answers 500, and Resend retries)',
  ).toBe(getFieldValue(report, 'delivery-event secret'))
  expect(String(signup.requireFirstName)).toBe(
    getFieldValue(report, 'require first name on signup'),
  )
  expect(signup.defaultTimezone ?? '(none)').toBe(
    getFieldValue(report, 'default timezone'),
  )
  expect(signup.defaultPostLoginPath || '(locale home page)').toBe(
    getFieldValue(report, 'default post-login path'),
  )
  expect(auth.ipAddress.ipAddressHeaders?.join(', ') ?? 'x-forwarded-for').toBe(
    getFieldValue(report, 'address headers'),
  )
  expect(auth.ipAddress.trustedProxies?.join(', ') ?? '(none)').toBe(
    getFieldValue(report, 'trusted proxies'),
  )
  expect(String(crypto.encryptionKeys.length)).toBe(
    getFieldValue(report, 'encryption keys'),
  )
  expect(social.google ? 'on' : 'off').toBe(
    getFieldValue(report, 'sign in with Google'),
  )
  expect(social.apple ? 'on' : 'off').toBe(
    getFieldValue(report, 'sign in with Apple'),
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

  const GOOGLE = { GOOGLE_CLIENT_ID: 'google-id', GOOGLE_CLIENT_SECRET: 's' }
  const APPLE = {
    APPLE_CLIENT_ID: 'apple-id',
    APPLE_CLIENT_SECRET: 'a-jwt',
    APPLE_RELAY_REGISTERED: 'true',
  }

  // Which providers a site has on is its choice. A row builds the config.
  it.each([
    ['Google only', GOOGLE, ['google']],
    ['Apple only', APPLE, ['apple']],
    ['both', { ...GOOGLE, ...APPLE }, ['google', 'apple']],
    ['neither', {}, []],
  ] as const)(
    'offers the providers that are on, and warns of none left off: %s',
    async (_, env, on) => {
      const { config, options, report } = await readWith(env)

      // The start-up report has no line about a provider.
      expect(
        report
          .flatMap((domain) => domain.warnings)
          .map((warning) => warning.envVar)
          .filter((envVar) => /^(APPLE|GOOGLE)_CLIENT/.test(envVar ?? '')),
      ).toEqual([])
      for (const [id, label] of [
        ['google', 'Google'],
        ['apple', 'Apple'],
      ] as const) {
        expect(getFieldValue(report, `sign in with ${label}`)).toBe(
          on.some((provider) => provider === id) ? 'on' : 'off',
        )
      }

      // The one list the sign-in screens and the finish step draw from, and
      // the admin panel's login with it.
      expect(Object.keys(options.social).sort()).toEqual([...on].sort())
      expect(getConfiguredSocialProviders(config)).toEqual(on)
      expect(
        (config.custom as { betterAuth: { login: { enableSocial: unknown } } })
          .betterAuth.login.enableSocial,
      ).toEqual(on)
    },
    120_000,
  )
})
