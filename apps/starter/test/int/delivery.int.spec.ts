import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * The site's delivery adapters, built from its `.env` at import: an
 * adapter named without what it needs is refused at boot, naming the
 * variable.
 */
const VARIABLES = [
  'BULK_EMAIL_ADAPTER',
  'BULK_EMAIL_RESEND_API_KEY',
  'EMAIL_ADAPTER',
  'EMAIL_FROM_ADDRESS',
  'EMAIL_SINK_DIR',
  'RESEND_API_KEY',
  'SMS_PROVIDER',
  'SMS_SINK_DIR',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_SECURE',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_FROM',
  'TWILIO_MESSAGING_SERVICE_SID',
]

const deliveryWith = async (env: Record<string, string>) => {
  for (const name of VARIABLES) vi.stubEnv(name, env[name])
  vi.resetModules()
  return import('@/adapters/delivery')
}

afterEach(() => {
  vi.doUnmock('@payloadcms/email-nodemailer')
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('the delivery adapters', () => {
  it('builds none with nothing set, so Payload logs mail', async () => {
    const delivery = await deliveryWith({})
    expect(delivery.emailAdapter).toBeUndefined()
    expect(delivery.bulkMailer).toBeUndefined()
    expect(delivery.smsAdapter).toBeUndefined()
  })

  it('takes Resend from its key, with no bulk mailer beside it, and refuses it named without one', async () => {
    const delivery = await deliveryWith({ RESEND_API_KEY: 're_1' })
    expect(typeof delivery.emailAdapter).toBe('function')
    // The bulk mailer has a key of its own, and takes nothing from this one.
    expect(delivery.bulkMailer).toBeUndefined()
    // An adapter it does not know is ignored, as the report says.
    const unknown = await deliveryWith({
      EMAIL_ADAPTER: 'mailgun',
      RESEND_API_KEY: 're_1',
    })
    expect(typeof unknown.emailAdapter).toBe('function')
    await expect(deliveryWith({ EMAIL_ADAPTER: 'resend' })).rejects.toThrow(
      'RESEND_API_KEY',
    )
  })

  it('builds the bulk mailer from its own key, whatever sends the other mail, and refuses it named without one', async () => {
    const alone = await deliveryWith({ BULK_EMAIL_RESEND_API_KEY: 're_bulk' })
    expect(alone.bulkMailer?.name).toBe('resend')
    expect(alone.emailAdapter).toBeUndefined()
    await expect(
      deliveryWith({ BULK_EMAIL_ADAPTER: 'resend', RESEND_API_KEY: 're_1' }),
    ).rejects.toThrow(
      'BULK_EMAIL_ADAPTER names resend but BULK_EMAIL_RESEND_API_KEY is not set.',
    )
  })

  it('builds Nodemailer from the SMTP variables and never without a host', async () => {
    await expect(deliveryWith({ EMAIL_ADAPTER: 'nodemailer' })).rejects.toThrow(
      'SMTP_HOST',
    )
    // The real adapter opens the connection it is given to verify it.
    vi.doMock('@payloadcms/email-nodemailer', () => ({
      nodemailerAdapter: async (args: unknown) => ({ args }),
    }))
    const delivery = await deliveryWith({
      EMAIL_ADAPTER: 'nodemailer',
      EMAIL_FROM_ADDRESS: 'hello@s.example',
      SMTP_HOST: 'smtp.s.example',
      SMTP_PORT: '465',
    })
    const built = (await delivery.emailAdapter) as unknown as {
      args: { defaultFromAddress: string; transportOptions: unknown }
    }
    expect(built.args.defaultFromAddress).toBe('hello@s.example')
    // A stalled server fails in seconds, not Nodemailer's minutes.
    expect(built.args.transportOptions).toEqual({
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      host: 'smtp.s.example',
      port: 465,
      secure: true,
      socketTimeout: 15_000,
    })
    // Nothing batches over SMTP: the bulk mailer is set apart.
    expect(delivery.bulkMailer).toBeUndefined()
    // A port that is not one keeps 587; secure is what is set, else 465's.
    const typo = await deliveryWith({
      EMAIL_ADAPTER: 'nodemailer',
      SMTP_HOST: 'smtp.s.example',
      SMTP_PORT: '58x',
      SMTP_SECURE: 'false',
    })
    expect(
      (
        (await typo.emailAdapter) as unknown as {
          args: { transportOptions: unknown }
        }
      ).args.transportOptions,
    ).toMatchObject({ host: 'smtp.s.example', port: 587, secure: false })
  })

  it('writes texts to the sink it names, and sends none otherwise', async () => {
    const delivery = await deliveryWith({
      SMS_PROVIDER: 'sink',
      SMS_SINK_DIR: '.texts',
    })
    expect(delivery.smsAdapter?.name).toBe('sink')
    expect((delivery.smsAdapter as { dir?: string }).dir).toBe('.texts')
    expect(
      (await deliveryWith({ SMS_PROVIDER: 'none' })).smsAdapter,
    ).toBeUndefined()
  })

  it('refuses Twilio without its credentials or a sender, and builds it from a number or a messaging service', async () => {
    const twilio = { SMS_PROVIDER: 'twilio' }
    const sid = { ...twilio, TWILIO_ACCOUNT_SID: 'AC1' }
    const token = { ...sid, TWILIO_AUTH_TOKEN: 'tok' }
    await expect(deliveryWith(twilio)).rejects.toThrow('TWILIO_ACCOUNT_SID')
    await expect(deliveryWith(sid)).rejects.toThrow('TWILIO_AUTH_TOKEN')
    await expect(deliveryWith(token)).rejects.toThrow('TWILIO_FROM')
    const byNumber = await deliveryWith({
      ...token,
      TWILIO_FROM: '+15550001111',
    })
    expect(byNumber.smsAdapter?.name).toBe('twilio')
    expect(byNumber.smsAdapter?.defaultFrom).toBe('+15550001111')
    const byService = await deliveryWith({
      ...token,
      TWILIO_MESSAGING_SERVICE_SID: 'MG123456789',
    })
    expect(byService.smsAdapter?.name).toBe('twilio')
  })

  it('gives a Twilio Messaging Service with no number of its own a sender', async () => {
    const { smsAdapter } = await deliveryWith({
      SMS_PROVIDER: 'twilio',
      TWILIO_ACCOUNT_SID: 'AC1',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_MESSAGING_SERVICE_SID: 'MG123456789',
    })
    // The SMS plugin's sender is the message's, then the adapter's; with
    // none it refuses every text before Twilio is asked. Twilio's adapter
    // sends by the service and ignores the sender when a service is set.
    expect(smsAdapter?.defaultFrom).toBe('MG123456789')
  })
})
