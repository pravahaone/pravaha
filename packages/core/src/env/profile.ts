import { isTestCaptchaSecret, turnstileCaptcha } from '../captcha/verify'
import { NO_CAPTCHA_VAR } from './captcha'
import {
  parseEnvBoolean,
  parseEnvList,
  parseEnvNumber,
  parseEnvRedirectPath,
  parseEnvTimezone,
} from './parsers'
import { getSiteOrigins } from './platform'
import {
  resolveEntry,
  type ConfigDescriber,
  type ConfigDomain,
  type ConfigEntry,
  type ConfigWarning,
} from './report'

const REQUIRE_FIRST_NAME_VAR = 'AUTH_REQUIRE_FIRST_NAME'
const DEFAULT_TIMEZONE_VAR = 'AUTH_DEFAULT_TIMEZONE'
const POST_LOGIN_PATH_VAR = 'AUTH_DEFAULT_POST_LOGIN_PATH'
const KEYS_VAR = 'FIELD_ENCRYPTION_KEYS'
const RECOVERY_WINDOW_VAR = 'ACCOUNT_RECOVERY_WINDOW_DAYS'
const SECRET_VAR = 'BETTER_AUTH_SECRET'
const IP_HEADERS_VAR = 'AUTH_IP_ADDRESS_HEADERS'
const TRUSTED_PROXIES_VAR = 'AUTH_TRUSTED_PROXIES'
/**
 * Better Auth's own variable for its base URL, which is not read: the base
 * URL is the site's.
 */
const RETIRED_URL_VAR = 'NEXT_PUBLIC_BETTER_AUTH_URL'

/**
 * Returns one variable's domain: its value as the reader took it, or why it
 * was ignored.
 */
const oneVariable =
  <T>({
    domain,
    envVar,
    envPrefix = envVar,
    fallback,
    name,
    parse,
    render,
  }: {
    domain: string
    envVar: string
    envPrefix?: string
    fallback: T
    name: string
    parse: (raw: string | undefined) => T | undefined
    render?: (value: T) => string
  }): ConfigDescriber =>
  (env) => {
    const { entry, warning } = resolveEntry<T>({
      envVar,
      fallback,
      name,
      parsed: parse(env[envVar]),
      raw: env[envVar],
      render,
    })
    return {
      domain,
      entries: [entry],
      envPrefix,
      knownEnvVars: [envVar],
      warnings: warning ? [warning] : [],
    }
  }

/**
 * Returns the boot report's domain for Better Auth's secret, set or not and
 * never any part of it, and for the variable no longer read.
 */
const describeAuth: ConfigDescriber = (env) => {
  const set = Boolean(env[SECRET_VAR]?.trim())
  const warnings: ConfigWarning[] = []
  if (!set) {
    warnings.push({
      envVar: SECRET_VAR,
      message:
        'UNSET. Better Auth refuses to start a production build without it, and elsewhere signs sessions with its public default secret, so they are not secret. Set it before any deployment.',
    })
  }
  if (env[RETIRED_URL_VAR]?.trim()) {
    warnings.push({
      envVar: RETIRED_URL_VAR,
      message:
        'Not read. The auth base URL is the server URL (NEXT_PUBLIC_SERVER_URL, or the deployment on Vercel); remove this variable.',
    })
  }
  return {
    domain: 'auth',
    entries: [
      {
        envVar: SECRET_VAR,
        name: 'auth secret',
        source: set ? 'env' : 'default',
        value: set ? 'set' : 'NOT SET',
      },
    ],
    envPrefix: 'BETTER_AUTH_',
    knownEnvVars: [RETIRED_URL_VAR, SECRET_VAR],
    warnings,
  }
}

/**
 * Returns the sign-in methods a site switched on, and a warning for each a
 * live site should not go without.
 */
const describeSignIn: ConfigDescriber = (env) => {
  const entries: ConfigEntry[] = []
  const warnings: ConfigWarning[] = []
  const captcha = turnstileCaptcha({
    origins: getSiteOrigins(env),
    secretKey: env.TURNSTILE_SECRET_KEY,
  }).auth
  const secret = env.TURNSTILE_SECRET_KEY?.trim()
  const testSecret = isTestCaptchaSecret(secret)
  // Cloudflare's 1x… secret passes every token; 2x… and 3x… refuse them.
  const passes = secret?.startsWith('1x') ?? false
  entries.push({
    envVar: 'TURNSTILE_SECRET_KEY',
    name: 'captcha',
    source: captcha ? 'env' : 'default',
    value: !captcha
      ? 'off'
      : testSecret
        ? `test secret (${captcha.provider}): every token ${passes ? 'passes' : 'is refused'}`
        : `on (${captcha.provider})`,
  })
  // Sign-up and every form a visitor sends take the same check.
  const forms =
    'sign-up and the forms a visitor sends (donations, registrations, stays, orders, subscriptions, form blocks)'
  if (!captcha) {
    warnings.push({
      envVar: 'TURNSTILE_SECRET_KEY',
      message: `No captcha secret: ${forms} are unprotected against bots. Acceptable in local development; a production build refuses to start unless ${NO_CAPTCHA_VAR}=true.`,
    })
  } else if (testSecret) {
    warnings.push({
      envVar: 'TURNSTILE_SECRET_KEY',
      message: `A Cloudflare test secret: ${forms} ${passes ? 'accept any token' : 'refuse every token'}. For tests only; a production build refuses to start with it unless the site's address is this machine.`,
    })
  }
  if (captcha && !env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
    warnings.push({
      envVar: 'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
      message: `A captcha secret without a site key: pages show no challenge, so ${forms} are refused for want of a token. Set both or neither.`,
    })
  }
  for (const [key, label, note] of [
    ['google', 'Google', ''],
    [
      'apple',
      'Apple',
      ', as expected until a real HTTPS domain and Apple Developer credentials exist (scripts/generate-apple-client-secret.mjs)',
    ],
  ] as const) {
    const envVar = `${key.toUpperCase()}_CLIENT_ID`
    const on = Boolean(
      env[envVar]?.trim() && env[`${key.toUpperCase()}_CLIENT_SECRET`]?.trim(),
    )
    entries.push({
      envVar,
      name: `sign in with ${label}`,
      source: on ? 'env' : 'default',
      value: on ? 'on' : 'off',
    })
    if (!on) {
      warnings.push({
        envVar,
        message: `No ${label} credentials (${envVar} and ${key.toUpperCase()}_CLIENT_SECRET): Sign in with ${label} is off${note}.`,
      })
    }
  }
  return {
    domain: 'sign-in',
    entries,
    knownEnvVars: [
      'APPLE_CLIENT_ID',
      'APPLE_CLIENT_SECRET',
      'APPLE_RELAY_REGISTERED',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
      NO_CAPTCHA_VAR,
      'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
      'TURNSTILE_SECRET_KEY',
    ],
    warnings,
  }
}

/**
 * Returns where the visitor's address is read, which the sign-in limits
 * count by; the profile module refuses a value it cannot use.
 */
const describeVisitorAddress: ConfigDescriber = (env) => {
  const headers = parseEnvList(env[IP_HEADERS_VAR])
  const proxies = parseEnvList(env[TRUSTED_PROXIES_VAR])
  return {
    domain: 'visitor address',
    entries: [
      {
        envVar: IP_HEADERS_VAR,
        name: 'address headers',
        source: headers.length > 0 ? 'env' : 'default',
        value: headers.join(', ') || 'x-forwarded-for',
      },
      {
        envVar: TRUSTED_PROXIES_VAR,
        name: 'trusted proxies',
        ...(proxies.length > 0
          ? {}
          : { note: 'a header with more than one address is not read' }),
        source: proxies.length > 0 ? 'env' : 'default',
        value: proxies.join(', ') || '(none)',
      },
    ],
    knownEnvVars: [IP_HEADERS_VAR, TRUSTED_PROXIES_VAR],
    warnings: [],
  }
}

/**
 * Returns how many field-encryption keys are set, never a key; they encrypt
 * the profile module's birthdate and the location module's signatures.
 */
export const describeFieldEncryption: ConfigDescriber = (env): ConfigDomain => {
  const keys = parseEnvList(env[KEYS_VAR])
  return {
    domain: 'field encryption',
    entries: [
      {
        envVar: KEYS_VAR,
        name: 'encryption keys',
        note: [
          "the birthdate and the legal entities' signatures",
          ...(keys.length > 1 ? ['the first writes, every one reads'] : []),
        ].join('; '),
        source: keys.length > 0 ? 'env' : 'default',
        value: String(keys.length),
      },
    ],
    knownEnvVars: [KEYS_VAR],
    warnings: [],
  }
}

/**
 * The report's domains for the variables the profile module's options are
 * read from; `pravaha()` adds them where the profile plugin is installed.
 */
export const PROFILE_DESCRIBERS: readonly ConfigDescriber[] = [
  oneVariable({
    domain: 'signup policy',
    envPrefix: 'AUTH_REQUIRE_',
    envVar: REQUIRE_FIRST_NAME_VAR,
    fallback: false,
    name: 'require first name on signup',
    parse: parseEnvBoolean,
  }),
  oneVariable({
    domain: 'default timezone',
    envVar: DEFAULT_TIMEZONE_VAR,
    fallback: '',
    name: 'default timezone',
    parse: parseEnvTimezone,
    render: (value) => value || '(none)',
  }),
  oneVariable({
    domain: 'default post-login path',
    envVar: POST_LOGIN_PATH_VAR,
    fallback: '',
    name: 'default post-login path',
    parse: parseEnvRedirectPath,
    render: (value) => value || '(locale home page)',
  }),
  oneVariable({
    domain: 'account recovery',
    envVar: RECOVERY_WINDOW_VAR,
    // The profile module's own default, which takes the same values.
    fallback: 30,
    name: 'recovery window (days)',
    parse: (raw) => {
      const days = parseEnvNumber(raw)
      return days !== undefined && days >= 0 ? days : undefined
    },
  }),
  describeFieldEncryption,
  describeAuth,
  describeSignIn,
  describeVisitorAddress,
]
