import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  getAppleWalletSettings,
  getBulkEmailSettings,
  getEmailSettings,
  getGoogleWalletSettings,
  postgresArgs,
  getSmsSettings,
} from '../src/env'
import { siteStorage } from '../src/storage/site-storage'

const saved = { ...process.env }
const env = (values: Record<string, string | undefined>) => {
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
}
afterEach(() => {
  process.env = { ...saved }
})

describe("a site's adapters, from its environment", () => {
  it('names the email adapter, and refuses one named without what it needs', () => {
    env({ EMAIL_ADAPTER: undefined, RESEND_API_KEY: 're_key' })
    expect(getEmailSettings()).toMatchObject({
      adapter: 'resend',
      options: { apiKey: 're_key' },
    })
    env({ EMAIL_ADAPTER: 'nodemailer', SMTP_HOST: undefined })
    expect(() => getEmailSettings()).toThrow(/SMTP_HOST/)
    env({ EMAIL_ADAPTER: undefined, RESEND_API_KEY: undefined })
    expect(getEmailSettings()).toBeUndefined()
  })

  it('names the bulk mailer by its own variables alone, and refuses one named without its key', () => {
    // Nothing is read from the single-message mailer's settings.
    env({
      BULK_EMAIL_ADAPTER: undefined,
      BULK_EMAIL_RESEND_API_KEY: undefined,
      EMAIL_ADAPTER: 'resend',
      RESEND_API_KEY: 're_key',
    })
    expect(getBulkEmailSettings()).toBeUndefined()
    env({ BULK_EMAIL_RESEND_API_KEY: ' re_bulk ' })
    expect(getBulkEmailSettings()).toEqual({
      adapter: 'resend',
      options: { apiKey: 're_bulk' },
    })
    // A provider it does not know is ignored, as the report says.
    env({ BULK_EMAIL_ADAPTER: 'mailgun' })
    expect(getBulkEmailSettings()?.adapter).toBe('resend')
    env({ BULK_EMAIL_ADAPTER: 'resend', BULK_EMAIL_RESEND_API_KEY: undefined })
    expect(() => getBulkEmailSettings()).toThrow(
      'BULK_EMAIL_ADAPTER names resend but BULK_EMAIL_RESEND_API_KEY is not set.',
    )
  })

  it('names the text-message gateway, and refuses Twilio without a sender', () => {
    env({
      SMS_PROVIDER: 'twilio',
      TWILIO_ACCOUNT_SID: 'AC1',
      TWILIO_AUTH_TOKEN: 'secret',
      TWILIO_FROM: undefined,
      TWILIO_MESSAGING_SERVICE_SID: undefined,
    })
    expect(() => getSmsSettings()).toThrow(/TWILIO_FROM/)
    env({ SMS_PROVIDER: 'sink', SMS_SINK_DIR: '.sms-sink' })
    expect(getSmsSettings()).toEqual({ dir: '.sms-sink', provider: 'sink' })
  })

  it('takes a wallet whole or not at all', () => {
    env({
      GOOGLE_WALLET_CREDENTIALS_JSON: undefined,
      GOOGLE_WALLET_ISSUER_ID: '338',
    })
    expect(() => getGoogleWalletSettings()).toThrow(/partly configured/)
    env({
      APPLE_WALLET_CERTIFICATE: undefined,
      APPLE_WALLET_KEY: undefined,
      APPLE_WALLET_PASS_TYPE_ID: undefined,
      APPLE_WALLET_TEAM_ID: undefined,
    })
    expect(getAppleWalletSettings()).toBeUndefined()
  })

  it("gives Postgres the site's migrations and a session on UTC", async () => {
    env({ DATABASE_URL: 'postgresql://db.example/site' })
    const args = postgresArgs({ migrations: [] })
    expect(args.pool?.connectionString).toBe('postgresql://db.example/site')
    expect(args.push).toBe(false)
    const query = vi.fn(async (_text: string) => ({}))
    await args.pool?.onConnect?.({ on: vi.fn(), query } as never)
    expect(String(query.mock.calls[0]?.[0])).toContain("SET TIME ZONE 'UTC'")
  })

  it('stores public and private uploads in their buckets', () => {
    const s3Storage = vi.fn((options: unknown) => ({ options }))
    const storage = siteStorage(
      {
        DeleteObjectCommand: vi.fn() as never,
        PutObjectCommand: vi.fn() as never,
        S3Client: vi.fn() as never,
        s3Storage: s3Storage as never,
        vercelBlobStorage: vi.fn() as never,
      },
      {
        accessKeyId: 'key',
        endpoint: 'https://s3.example.com',
        forcePathStyle: false,
        privateBucket: 'private',
        provider: 's3',
        publicBucket: 'public',
        region: 'auto',
        secretAccessKey: 'secret',
      },
    )
    storage?.adapters({ private: ['documents'], public: ['media'] })
    expect(s3Storage.mock.calls.map(([options]) => options)).toMatchObject([
      { bucket: 'public', collections: { media: true } },
      {
        bucket: 'private',
        collections: { documents: { signedDownloads: {} } },
      },
    ])
  })
})

describe('Vercel Blob without its library', () => {
  it('is refused, naming what the site must pass', () => {
    expect(() =>
      siteStorage(
        {
          DeleteObjectCommand: vi.fn() as never,
          PutObjectCommand: vi.fn() as never,
          S3Client: vi.fn() as never,
          s3Storage: vi.fn() as never,
        },
        { provider: 'vercel-blob', token: 'vercel_blob_rw_token' },
      ),
    ).toThrow(/vercelBlobStorage/)
  })
})
