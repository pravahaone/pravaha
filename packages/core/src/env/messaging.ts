import type { ResolvedMessagingOptions } from '@pravahaone/payload-messaging'

import { isThisMachine } from './get-server-url'
import type {
  ConfigDescriber,
  ConfigDomain,
  ConfigEntry,
  ConfigWarning,
} from './report'

const EMAIL_ADAPTER_VAR = 'EMAIL_ADAPTER'
const RESEND_API_KEY_VAR = 'RESEND_API_KEY'
const SMTP_HOST_VAR = 'SMTP_HOST'
const SMTP_PORT_VAR = 'SMTP_PORT'
const SMTP_USER_VAR = 'SMTP_USER'
const SMTP_PASS_VAR = 'SMTP_PASS'
const SMTP_SECURE_VAR = 'SMTP_SECURE'
const EMAIL_FROM_ADDRESS_VAR = 'EMAIL_FROM_ADDRESS'
const EMAIL_FROM_NAME_VAR = 'EMAIL_FROM_NAME'
const EMAIL_SINK_VAR = 'EMAIL_SINK_DIR'
const BULK_EMAIL_ADAPTER_VAR = 'BULK_EMAIL_ADAPTER'
const BULK_EMAIL_RESEND_API_KEY_VAR = 'BULK_EMAIL_RESEND_API_KEY'
const SMS_PROVIDER_VAR = 'SMS_PROVIDER'
const SMS_SINK_VAR = 'SMS_SINK_DIR'
const TWILIO_ACCOUNT_SID_VAR = 'TWILIO_ACCOUNT_SID'
const TWILIO_AUTH_TOKEN_VAR = 'TWILIO_AUTH_TOKEN'
const TWILIO_FROM_VAR = 'TWILIO_FROM'
const TWILIO_MESSAGING_SERVICE_SID_VAR = 'TWILIO_MESSAGING_SERVICE_SID'

/**
 * The adapters `EMAIL_ADAPTER` may name; unset means Resend when its key is
 * there, none otherwise.
 */
const EMAIL_ADAPTERS = ['resend', 'nodemailer'] as const
type EmailAdapterId = (typeof EMAIL_ADAPTERS)[number]

/** The gateways `SMS_PROVIDER` may name; unset means none. */
const SMS_PROVIDERS = ['none', 'sink', 'twilio'] as const
type SmsProviderId = (typeof SMS_PROVIDERS)[number]

/**
 * Returns a variable's value without surrounding space, or undefined when it
 * holds none.
 */
const trimmed = (value: string | undefined): string | undefined =>
  value?.trim() || undefined

/**
 * Returns `EMAIL_ADAPTER` as the report reads it; undefined when it names
 * nothing known.
 */
const parseEmailAdapterId = (
  raw: string | undefined,
): EmailAdapterId | undefined => {
  const value = raw?.trim().toLowerCase()
  return EMAIL_ADAPTERS.find((id) => id === value)
}

/**
 * Returns `SMS_PROVIDER` as the report reads it; undefined when it names
 * nothing known.
 */
const parseSmsProviderId = (
  raw: string | undefined,
): SmsProviderId | undefined => {
  const value = raw?.trim().toLowerCase()
  return SMS_PROVIDERS.find((id) => id === value)
}

/**
 * Returns the adapter the environment chooses: named, or implied by the
 * Resend key.
 */
const emailAdapterId = (
  env: Record<string, string | undefined>,
): EmailAdapterId | undefined =>
  parseEmailAdapterId(env[EMAIL_ADAPTER_VAR]) ??
  (trimmed(env[RESEND_API_KEY_VAR]) ? 'resend' : undefined)

/**
 * Returns the email domain of the boot report: which adapter sends, who
 * messages come from, whether the sink is on, when a message written inside
 * a write goes out, and what sends a mailing, never a key. `given` says
 * whether the site set `config.email` at all, since an adapter the
 * environment did not name is still one; a disabled messaging plugin applies
 * no sender and queues nothing.
 *
 * The sink writes live credentials to disk (verification links, one-time
 * codes), so the report warns whenever it is on.
 */
export const describeEmail =
  (
    { disabled, mail, site }: ResolvedMessagingOptions,
    { given, mailings }: { given: boolean; mailings: boolean },
  ): ConfigDescriber =>
  (env): ConfigDomain => {
    const entries: ConfigEntry[] = []
    const warnings: ConfigWarning[] = []
    const raw = trimmed(env[EMAIL_ADAPTER_VAR])
    const adapter = emailAdapterId(env)
    const ignored = raw !== undefined && !parseEmailAdapterId(raw)

    if (ignored) {
      warnings.push({
        envVar: EMAIL_ADAPTER_VAR,
        message: `${EMAIL_ADAPTER_VAR}="${raw}" is not one of ${EMAIL_ADAPTERS.join(', ')}, so it is ignored.`,
      })
    }
    entries.push({
      envVar: EMAIL_ADAPTER_VAR,
      name: 'adapter',
      ...(ignored
        ? {
            note: `"${raw}" is not one of ${EMAIL_ADAPTERS.join(', ')}; ignored`,
          }
        : {}),
      source: ignored ? 'invalid' : adapter ? 'env' : 'default',
      value:
        adapter ??
        (given ? "(the site's own)" : '(none: email is logged, not sent)'),
    })
    if (adapter === 'nodemailer') {
      entries.push({
        envVar: SMTP_HOST_VAR,
        name: 'smtp host',
        source: 'env',
        value: `${trimmed(env[SMTP_HOST_VAR]) ?? ''}:${trimmed(env[SMTP_PORT_VAR]) ?? '587'}`,
      })
    }
    // A disabled messaging plugin applies no sender: the adapter's own goes
    // out.
    const unapplied = "(the adapter's default: the plugin is disabled)"
    entries.push({
      envVar: EMAIL_FROM_ADDRESS_VAR,
      name: 'from address',
      source: mail.sender.address && !disabled ? 'env' : 'default',
      value: disabled
        ? unapplied
        : (mail.sender.address ??
          (site.identity
            ? "(the site's contact address)"
            : "(the adapter's default)")),
    })
    entries.push({
      envVar: EMAIL_FROM_NAME_VAR,
      name: 'from name',
      source: mail.sender.name && !disabled ? 'env' : 'default',
      value: disabled
        ? unapplied
        : (mail.sender.name ??
          (site.identity ? '(the site name)' : "(the adapter's default)")),
    })
    entries.push({
      envVar: EMAIL_SINK_VAR,
      name: 'mail sink',
      source: mail.sink ? 'env' : 'default',
      value: mail.sink ?? 'off',
    })
    entries.push({
      name: 'mail from a write',
      source: 'default',
      value: disabled
        ? 'sent at once, not queued: the plugin is disabled'
        : mail.afterResponse
          ? 'queued with the write, sent after the response'
          : 'queued with the write, sent by the scheduled job run',
    })
    entries.push({
      name: 'bulk mailer',
      source: mail.bulk ? 'env' : 'default',
      value: mail.bulk
        ? mail.bulk.name
        : mail.sink
          ? '(the sink stands in)'
          : '(none: mailings cannot be sent)',
    })

    const bulkRaw = trimmed(env[BULK_EMAIL_ADAPTER_VAR])
    if (bulkRaw !== undefined && bulkRaw.toLowerCase() !== 'resend') {
      warnings.push({
        envVar: BULK_EMAIL_ADAPTER_VAR,
        message: `${BULK_EMAIL_ADAPTER_VAR}="${bulkRaw}" is not resend, so it is ignored.`,
      })
    }
    if (mailings && !mail.bulk && !mail.sink) {
      warnings.push({
        envVar: BULK_EMAIL_RESEND_API_KEY_VAR,
        message: `No bulk mailer is set, so newsletter mailings cannot be sent. Set ${BULK_EMAIL_RESEND_API_KEY_VAR}; it may hold the same key as ${RESEND_API_KEY_VAR}.`,
      })
    }
    if (mail.sink) {
      warnings.push({
        envVar: EMAIL_SINK_VAR,
        message:
          'Outbound email is being WRITTEN TO DISK: verification links, magic-link URLs and OTP codes are live credentials. Development only.',
      })
    }

    return {
      domain: 'email',
      entries,
      knownEnvVars: [
        EMAIL_ADAPTER_VAR,
        RESEND_API_KEY_VAR,
        SMTP_HOST_VAR,
        SMTP_PORT_VAR,
        SMTP_USER_VAR,
        SMTP_PASS_VAR,
        SMTP_SECURE_VAR,
        EMAIL_FROM_ADDRESS_VAR,
        EMAIL_FROM_NAME_VAR,
        EMAIL_SINK_VAR,
        BULK_EMAIL_ADAPTER_VAR,
        BULK_EMAIL_RESEND_API_KEY_VAR,
      ],
      warnings,
    }
  }

/**
 * Returns the SMS domain of the boot report: the gateway `SMS_PROVIDER` names
 * for the SMS plugin the site installs, or that none does and the
 * channels that need one are off. The sink writes live codes to disk, so
 * the report warns whenever it is on.
 */
export const describeSms: ConfigDescriber = (env): ConfigDomain => {
  const entries: ConfigEntry[] = []
  const warnings: ConfigWarning[] = []
  const raw = trimmed(env[SMS_PROVIDER_VAR])
  const parsed = parseSmsProviderId(raw)
  const provider = parsed === 'none' ? undefined : parsed
  const ignored = raw !== undefined && !parsed

  if (ignored) {
    warnings.push({
      envVar: SMS_PROVIDER_VAR,
      message: `${SMS_PROVIDER_VAR}="${raw}" is not one of ${SMS_PROVIDERS.join(', ')}, so no gateway sends.`,
    })
  }
  entries.push({
    envVar: SMS_PROVIDER_VAR,
    name: 'provider',
    ...(ignored
      ? {
          note: `"${raw}" is not one of ${SMS_PROVIDERS.join(', ')}; ignored`,
        }
      : {}),
    source: ignored ? 'invalid' : parsed ? 'env' : 'default',
    value: provider ?? 'none',
  })

  if (provider === 'twilio') {
    const service = trimmed(env[TWILIO_MESSAGING_SERVICE_SID_VAR])
    entries.push({
      envVar: service ? TWILIO_MESSAGING_SERVICE_SID_VAR : TWILIO_FROM_VAR,
      name: 'sender',
      source: 'env',
      value: service ? `messaging service ${service.slice(0, 6)}…` : 'a number',
    })
  }

  if (provider === 'sink') {
    const dir = trimmed(env[SMS_SINK_VAR])
    entries.push({
      envVar: SMS_SINK_VAR,
      name: 'sink directory',
      source: dir ? 'env' : 'default',
      value: dir ?? '.sms-sink',
    })
    warnings.push({
      envVar: SMS_PROVIDER_VAR,
      message:
        'Text messages are being WRITTEN TO DISK, not sent - verification codes and 2FA codes are live credentials. Development only.',
    })
  }

  if (!provider) {
    warnings.push({
      envVar: SMS_PROVIDER_VAR,
      message:
        'No SMS provider: phone-number verification and the SMS 2FA channel are unavailable (the account page says so). Set SMS_PROVIDER to enable them.',
    })
  }

  return {
    domain: 'sms',
    entries,
    envPrefix: 'SMS_',
    knownEnvVars: [
      SMS_PROVIDER_VAR,
      SMS_SINK_VAR,
      TWILIO_ACCOUNT_SID_VAR,
      TWILIO_AUTH_TOKEN_VAR,
      TWILIO_FROM_VAR,
      TWILIO_MESSAGING_SERVICE_SID_VAR,
    ],
    warnings,
  }
}

/**
 * Returns whether this is a deployed site, which refuses a sink and needs
 * what it sends with: a production build or start whose site is not this
 * machine's. A local address is allowed, since end-to-end tests run against
 * a production build.
 */
const isDeployedBuild = (serverURL: string | undefined): boolean => {
  if (process.env.NODE_ENV !== 'production') return false
  return !isThisMachine(serverURL)
}

/**
 * Stops a production build or start whose messaging writes a mail sink:
 * the files are every sign-in link and code.
 */
export const assertNoMailSinkInProduction = (
  sink: string | undefined,
  serverURL: string | undefined,
): void => {
  if (!sink || !isDeployedBuild(serverURL)) return
  throw new Error(
    `${EMAIL_SINK_VAR} (the messaging plugin's mail.sink) is set in a production build whose serverURL (${serverURL || 'unset'}) is not localhost. It writes every sign-in link and code to disk; unset it.`,
  )
}

/**
 * Stops a production build or start of a site that sends mailings and has no
 * bulk mailer: it would take an issue and then fail it. A local address is
 * allowed, where the sink stands in or the report warns.
 */
export const assertBulkMailerInProduction = (
  bulk: ResolvedMessagingOptions['mail']['bulk'],
  serverURL: string | undefined,
): void => {
  if (bulk || !isDeployedBuild(serverURL)) return
  throw new Error(
    `${BULK_EMAIL_RESEND_API_KEY_VAR} (the messaging plugin's mail.bulk) is unset in a production build whose serverURL (${serverURL || 'unset'}) is not localhost, and the subscription module sends mailings, so no newsletter issue could be sent. Set it; it may hold the same key as ${RESEND_API_KEY_VAR}.`,
  )
}

/**
 * Stops a production build or start whose `SMS_PROVIDER` is the sink: it
 * writes every text-message code to disk and sends none.
 */
export const assertNoSmsSinkInProduction = (
  serverURL: string | undefined,
  env: Record<string, string | undefined> = process.env,
): void => {
  if (
    parseSmsProviderId(env[SMS_PROVIDER_VAR]) !== 'sink' ||
    !isDeployedBuild(serverURL)
  ) {
    return
  }
  throw new Error(
    `${SMS_PROVIDER_VAR} is "sink" in a production build whose serverURL (${serverURL || 'unset'}) is not localhost. It writes every text-message code to disk and sends none; name a gateway.`,
  )
}
