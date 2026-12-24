import { describe, expect, it } from 'vitest'

import { formatConfigReport, PROFILE_DESCRIBERS } from '../src/env'

const domain = (name: string, env: Record<string, string | undefined>) => {
  const describe = PROFILE_DESCRIBERS.find(
    (describer) => describer({}).domain === name,
  )
  if (!describe) throw new Error(`no ${name} domain`)
  return describe(env)
}

describe('the report on profile’s variables', () => {
  it('says how a variable was read, and why one was ignored', () => {
    expect(
      domain('signup policy', { AUTH_REQUIRE_FIRST_NAME: 'yes' }).entries[0],
    ).toMatchObject({ source: 'env', value: 'true' })
    expect(
      domain('default timezone', { AUTH_DEFAULT_TIMEZONE: 'Mars/Olympus' })
        .warnings,
    ).toHaveLength(1)
    expect(domain('default timezone', {})).toMatchObject({
      entries: [{ source: 'default', value: '(none)' }],
      warnings: [],
    })
  })

  it('reads the recovery window as profile does, its own default where unusable', () => {
    expect(domain('account recovery', {}).entries[0]).toMatchObject({
      source: 'default',
      value: '30',
    })
    expect(
      domain('account recovery', { ACCOUNT_RECOVERY_WINDOW_DAYS: '14' })
        .entries[0],
    ).toMatchObject({ source: 'env', value: '14' })
    const negative = domain('account recovery', {
      ACCOUNT_RECOVERY_WINDOW_DAYS: '-1',
    })
    expect(negative.entries[0]).toMatchObject({
      source: 'invalid',
      value: '30',
    })
    expect(negative.warnings).toHaveLength(1)
  })

  it('names where the visitor’s address is read', () => {
    expect(domain('visitor address', {}).entries).toMatchObject([
      { source: 'default', value: 'x-forwarded-for' },
      {
        note: 'a header with more than one address is not read',
        source: 'default',
        value: '(none)',
      },
    ])
    expect(
      domain('visitor address', {
        AUTH_IP_ADDRESS_HEADERS: 'cf-connecting-ip',
        AUTH_TRUSTED_PROXIES: '10.0.0.0/8, 192.0.2.10',
      }).entries,
    ).toMatchObject([
      { source: 'env', value: 'cf-connecting-ip' },
      { source: 'env', value: '10.0.0.0/8, 192.0.2.10' },
    ])
  })

  it('counts the encryption keys and never prints one', () => {
    const secret = 'A'.repeat(44)
    const report = domain('field encryption', {
      FIELD_ENCRYPTION_KEYS: `${secret},${'B'.repeat(44)}`,
    })
    expect(report.entries[0]).toMatchObject({ source: 'env', value: '2' })
    expect(formatConfigReport([report]).join('\n')).not.toContain(secret)
    for (const unset of [undefined, '', ' , ']) {
      expect(
        domain('field encryption', { FIELD_ENCRYPTION_KEYS: unset }).entries[0],
      ).toMatchObject({ source: 'default', value: '0' })
    }
  })

  it('warns of a missing captcha, and prints no secret', () => {
    expect(
      domain('sign-in', {}).warnings.map((warning) => warning.envVar),
    ).toEqual(['TURNSTILE_SECRET_KEY'])
    const report = domain('sign-in', {
      GOOGLE_CLIENT_ID: 'google-id',
      GOOGLE_CLIENT_SECRET: 'google-secret-value',
      TURNSTILE_SECRET_KEY: 'turnstile-secret-value',
    })
    expect(report.entries.map((entry) => entry.value)).toEqual([
      'on (cloudflare-turnstile)',
      'on',
      'off',
    ])
    // A secret with no site key refuses every visitor form.
    expect(report.warnings.map((warning) => warning.envVar)).toContain(
      'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
    )
    expect(
      domain('sign-in', { APPLE_CLIENT_ID: 'apple-id' }).entries[2],
    ).toMatchObject({ value: 'off' })
    const rendered = formatConfigReport([report]).join('\n')
    expect(rendered).not.toContain('turnstile-secret-value')
    expect(rendered).not.toContain('google-secret-value')
  })

  it('warns of no provider a site left off, and of each pair half set', () => {
    const google = {
      GOOGLE_CLIENT_ID: 'google-id',
      GOOGLE_CLIENT_SECRET: 'google-secret-value',
    }
    const apple = { APPLE_CLIENT_ID: 'apple-id', APPLE_CLIENT_SECRET: 'a-jwt' }
    const warned = (env: Record<string, string>) =>
      domain('sign-in', env)
        .warnings.filter((warning) => warning.envVar?.endsWith('_CLIENT_ID'))
        .map((warning) => warning.message)

    // Which providers a site has on is its choice: one, the other, both
    // or neither.
    for (const env of [google, apple, { ...google, ...apple }, {}]) {
      expect(warned(env)).toEqual([])
    }
    // A pair half set is a mistake, whatever else is on.
    const half: Record<string, string>[] = [
      { ...google, APPLE_CLIENT_ID: 'apple-id' },
      { APPLE_CLIENT_SECRET: 'a-jwt' },
    ]
    for (const env of half) {
      expect(warned(env)).toEqual([
        'One of APPLE_CLIENT_ID and APPLE_CLIENT_SECRET is set without the other: Sign in with Apple is off.',
      ])
    }
    expect(warned({ ...apple, GOOGLE_CLIENT_SECRET: 'a-secret' })).toEqual([
      'One of GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET is set without the other: Sign in with Google is off.',
    ])
  })

  it('says a Cloudflare test secret lets every token through', () => {
    const report = domain('sign-in', {
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
      TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
    })
    expect(report.entries[0]?.value).toMatch(/^test secret.*passes$/)
    expect(report.warnings.map((warning) => warning.message)).toEqual(
      expect.arrayContaining([expect.stringMatching(/accept any token/)]),
    )
    // The always-fails secret says so, not the opposite.
    expect(
      domain('sign-in', {
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: '2x00000000000000000000AB',
        TURNSTILE_SECRET_KEY: '2x0000000000000000000000000000000AA',
      }).entries[0]?.value,
    ).toMatch(/is refused$/)
  })

  it('says Better Auth’s own URL is not read', () => {
    expect(
      domain('auth', {
        BETTER_AUTH_SECRET: 'b1946ac92492d2347c6235b4d2611184',
        NEXT_PUBLIC_BETTER_AUTH_URL: 'https://elsewhere.example.org',
      }).warnings.map((warning) => warning.envVar),
    ).toEqual(['NEXT_PUBLIC_BETTER_AUTH_URL'])
  })
})
