import { describe, expect, it, vi } from 'vitest'

import type { Config } from 'payload'

import {
  getMessagingOptions,
  messagingPlugin,
  resendBulk,
  type MessagingOptions,
} from '@pravahaone/payload-messaging'

import {
  describeEmail,
  describeSms,
  assertBulkMailerInProduction,
  assertNoMailSinkInProduction,
  assertNoSmsSinkInProduction,
} from '../src/env/messaging'
import { describeSubscription } from '../src/env/subscription'

// The options as messaging resolved them on a site's config.
const resolvedFrom = async (options?: MessagingOptions) =>
  getMessagingOptions(
    await messagingPlugin(options)({
      collections: [],
      plugins: [],
    } as unknown as Config),
  )

describe('the boot report on messaging', () => {
  it('reads an empty provider or adapter as unset', async () => {
    const sms = describeSms({ SMS_PROVIDER: '' })
    expect(sms.entries[0]).toMatchObject({ source: 'default', value: 'none' })
    expect(
      sms.warnings.map((warning) => warning.message).join(' '),
    ).not.toMatch(/is not one of/)
    const email = describeEmail(await resolvedFrom(), {
      given: false,
      mailings: false,
    })({
      EMAIL_ADAPTER: ' ',
    })
    expect(email.entries[0]).toMatchObject({ source: 'default' })
    expect(email.warnings).toEqual([])
  })

  it('names a Twilio gateway’s messaging service, never its token', () => {
    const env = {
      SMS_PROVIDER: 'twilio',
      TWILIO_ACCOUNT_SID: 'AC1',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_MESSAGING_SERVICE_SID: 'MG123456789',
    }
    const sms = describeSms(env)
    expect(sms.entries.find((entry) => entry.name === 'provider')?.value).toBe(
      'twilio',
    )
    expect(sms.entries.find((entry) => entry.name === 'sender')?.value).toBe(
      'messaging service MG1234…',
    )
    expect(sms.warnings).toEqual([])
    // Never the token: the report names variables, not values.
    expect(JSON.stringify(sms)).not.toContain('tok')
  })

  it('names the adapter, the sender’s source, the sink and the gateway, and warns of what writes to disk', async () => {
    const env = {
      EMAIL_SINK_DIR: '.email-sink',
      RESEND_API_KEY: 're_1',
      SMS_PROVIDER: 'sink',
    }
    const resolved = await resolvedFrom({
      mail: { bulk: resendBulk({ apiKey: 're_1' }), sink: '.email-sink' },
    })
    const email = describeEmail(resolved, { given: true, mailings: false })(env)
    expect(email.domain).toBe('email')
    expect(email.entries.find((entry) => entry.name === 'adapter')?.value).toBe(
      'resend',
    )
    expect(
      email.entries.find((entry) => entry.name === 'bulk mailer')?.value,
    ).toBe('resend')
    expect(email.warnings.map((warning) => warning.envVar)).toEqual([
      'EMAIL_SINK_DIR',
    ])
    const sms = describeSms(env)
    expect(sms.entries.find((entry) => entry.name === 'provider')?.value).toBe(
      'sink',
    )
    expect(
      sms.entries.find((entry) => entry.name === 'sink directory')?.value,
    ).toBe('.sms-sink')
    expect(sms.warnings).toHaveLength(1)
    expect(describeSms({}).warnings[0]?.message).toMatch(/No SMS provider/)
    const noTexts = describeSms({ SMS_PROVIDER: 'none' })
    expect(noTexts.entries[0]).toMatchObject({ source: 'env', value: 'none' })
    expect(noTexts.warnings).toHaveLength(1)
    const bare = await resolvedFrom()
    const none = describeEmail(bare, { given: false, mailings: false })({})
    expect(none.entries.find((entry) => entry.name === 'adapter')?.value).toBe(
      '(none: email is logged, not sent)',
    )
    expect(none.warnings).toEqual([])
  })
})

describe('a name the site does not know', () => {
  it('is reported as ignored, with a warning, for the email adapter and the SMS gateway', async () => {
    const email = describeEmail(await resolvedFrom(), {
      given: false,
      mailings: false,
    })({
      EMAIL_ADAPTER: 'mailgun',
    })
    expect(email.entries[0]).toMatchObject({
      source: 'invalid',
      value: '(none: email is logged, not sent)',
    })
    expect(email.warnings.map((warning) => warning.envVar)).toEqual([
      'EMAIL_ADAPTER',
    ])
    const sms = describeSms({ SMS_PROVIDER: 'nexmo' })
    expect(sms.entries[0]).toMatchObject({ source: 'invalid', value: 'none' })
    expect(sms.warnings.map((warning) => warning.envVar)).toContain(
      'SMS_PROVIDER',
    )
  })
})

describe('the newsletter’s variables', () => {
  it('names the reply-to address, and whether the webhook secret is set but never the secret', () => {
    expect(describeSubscription({}).entries).toMatchObject([
      { source: 'default', value: "(the sender's address)" },
      {
        source: 'default',
        value: '(unset: the webhook answers 500, and Resend retries)',
      },
    ])
    const set = describeSubscription({
      EMAIL_REPLY_TO: ' replies@example.org ',
      RESEND_WEBHOOK_SECRET: 'whsec_value',
    })
    expect(set.entries).toMatchObject([
      { source: 'env', value: 'replies@example.org' },
      { source: 'env', value: 'set' },
    ])
    expect(JSON.stringify(set)).not.toContain('whsec_value')
  })
})

describe('the mail sink', () => {
  it('is refused by a production build, unless the site runs on localhost', () => {
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(() =>
        assertNoMailSinkInProduction('.email-sink', 'https://example.com'),
      ).toThrow(/EMAIL_SINK_DIR/)
      expect(() => assertNoMailSinkInProduction('.email-sink', '')).toThrow(
        /EMAIL_SINK_DIR/,
      )
      expect(() =>
        assertNoMailSinkInProduction('.email-sink', 'http://localhost:3000'),
      ).not.toThrow()
      expect(() =>
        assertNoMailSinkInProduction(undefined, 'https://example.com'),
      ).not.toThrow()
    } finally {
      vi.unstubAllEnvs()
    }
    expect(() =>
      assertNoMailSinkInProduction('.email-sink', 'https://example.com'),
    ).not.toThrow()
  })
})

describe('a site that sends mailings', () => {
  it('is refused by a production build without a bulk mailer, unless it runs on localhost', () => {
    const bulk = resendBulk({ apiKey: 're_bulk' })
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(() =>
        assertBulkMailerInProduction(undefined, 'https://example.com'),
      ).toThrow(
        "BULK_EMAIL_RESEND_API_KEY (the messaging plugin's mail.bulk) is unset in a production build whose serverURL (https://example.com) is not localhost, and the subscription module sends mailings, so no newsletter issue could be sent. Set it; it may hold the same key as RESEND_API_KEY.",
      )
      expect(() => assertBulkMailerInProduction(undefined, '')).toThrow(
        /BULK_EMAIL_RESEND_API_KEY/,
      )
      expect(() =>
        assertBulkMailerInProduction(undefined, 'http://localhost:3000'),
      ).not.toThrow()
      expect(() =>
        assertBulkMailerInProduction(bulk, 'https://example.com'),
      ).not.toThrow()
    } finally {
      vi.unstubAllEnvs()
    }
    expect(() =>
      assertBulkMailerInProduction(undefined, 'https://example.com'),
    ).not.toThrow()
  })

  it('is warned in the report where it has neither a bulk mailer nor a sink', async () => {
    const bare = await resolvedFrom()
    const warned = describeEmail(bare, { given: true, mailings: true })({
      RESEND_API_KEY: 're_1',
    })
    expect(warned.warnings).toEqual([
      {
        envVar: 'BULK_EMAIL_RESEND_API_KEY',
        message:
          'No bulk mailer is set, so newsletter mailings cannot be sent. Set BULK_EMAIL_RESEND_API_KEY; it may hold the same key as RESEND_API_KEY.',
      },
    ])
    expect(
      warned.entries.find((entry) => entry.name === 'bulk mailer')?.value,
    ).toBe('(none: mailings cannot be sent)')
    expect(warned.knownEnvVars).toEqual(
      expect.arrayContaining([
        'BULK_EMAIL_ADAPTER',
        'BULK_EMAIL_RESEND_API_KEY',
      ]),
    )
    // A site that sends no mailings is told nothing.
    expect(
      describeEmail(bare, { given: true, mailings: false })({}).warnings,
    ).toEqual([])
    // The sink stands in, and so does a bulk mailer.
    const sunk = await resolvedFrom({ mail: { sink: '.email-sink' } })
    expect(
      describeEmail(sunk, { given: true, mailings: true })({}).warnings.map(
        (warning) => warning.envVar,
      ),
    ).toEqual(['EMAIL_SINK_DIR'])
    const set = await resolvedFrom({
      mail: { bulk: resendBulk({ apiKey: 're_bulk' }) },
    })
    expect(
      describeEmail(set, { given: true, mailings: true })({}).warnings,
    ).toEqual([])
  })

  it('is told of a bulk provider the site does not know', async () => {
    const email = describeEmail(await resolvedFrom(), {
      given: false,
      mailings: false,
    })({ BULK_EMAIL_ADAPTER: 'mailgun' })
    expect(email.warnings).toEqual([
      {
        envVar: 'BULK_EMAIL_ADAPTER',
        message:
          'BULK_EMAIL_ADAPTER="mailgun" is not resend, so it is ignored.',
      },
    ])
  })
})

describe('the text-message sink', () => {
  it('is refused by a production build, unless the site runs on localhost', () => {
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(() =>
        assertNoSmsSinkInProduction('https://example.com', {
          SMS_PROVIDER: 'sink',
        }),
      ).toThrow(/SMS_PROVIDER/)
      expect(() =>
        assertNoSmsSinkInProduction('', { SMS_PROVIDER: ' Sink ' }),
      ).toThrow(/SMS_PROVIDER/)
      expect(() =>
        assertNoSmsSinkInProduction('http://localhost:3000', {
          SMS_PROVIDER: 'sink',
        }),
      ).not.toThrow()
      expect(() =>
        assertNoSmsSinkInProduction('https://example.com', {
          SMS_PROVIDER: 'twilio',
        }),
      ).not.toThrow()
    } finally {
      vi.unstubAllEnvs()
    }
    expect(() =>
      assertNoSmsSinkInProduction('https://example.com', {
        SMS_PROVIDER: 'sink',
      }),
    ).not.toThrow()
  })
})
