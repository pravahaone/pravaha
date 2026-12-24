import { describe, expect, it } from 'vitest'

import {
  redactSecrets,
  getConfigWarnings,
  formatConfigReport,
  logEffectiveConfig,
  resolveEntry,
  scanForUnknownVars,
  type ConfigDomain,
} from '../src/env'
import { getServerUrlFrom, getServerUrlSource } from '../src/env/get-server-url'

describe('the site’s origin in an environment', () => {
  it('is a preview deployment’s own address, then the configured one, then production’s', () => {
    const vercel = {
      VERCEL_PROJECT_PRODUCTION_URL: 'example.org',
      VERCEL_URL: 'example-git-branch.vercel.app',
    }
    expect(getServerUrlFrom({ ...vercel, VERCEL_ENV: 'preview' })).toBe(
      'https://example-git-branch.vercel.app',
    )
    expect(getServerUrlFrom({ ...vercel, VERCEL_ENV: 'production' })).toBe(
      'https://example.org',
    )
    expect(
      getServerUrlFrom({
        NEXT_PUBLIC_SERVER_URL: 'https://staging.example.org',
      }),
    ).toBe('https://staging.example.org')
    expect(getServerUrlFrom({})).toBe('http://localhost:3000')
  })

  it('is the origin of the configured address, and refuses one that is not a web address', () => {
    expect(
      getServerUrlFrom({ NEXT_PUBLIC_SERVER_URL: 'https://example.com/' }),
    ).toBe('https://example.com')
    expect(
      getServerUrlFrom({ NEXT_PUBLIC_SERVER_URL: ' https://example.com/en ' }),
    ).toBe('https://example.com')
    for (const refused of ['example.com', 'ftp://example.com']) {
      expect(getServerUrlSource({ NEXT_PUBLIC_SERVER_URL: refused })).toEqual({
        refused,
        url: 'http://localhost:3000',
      })
    }
  })
})

describe('resolveEntry: the three sources', () => {
  it('reports a usable value as env', () => {
    const { entry, value, warning } = resolveEntry({
      envVar: 'X',
      fallback: 18,
      name: 'threshold',
      parsed: 16,
      raw: '16',
    })
    expect(entry.source).toBe('env')
    expect(entry.value).toBe('16')
    expect(value).toBe(16)
    expect(warning).toBeUndefined()
  })

  it('reports an unset variable as default, with no warning', () => {
    const { entry, value, warning } = resolveEntry({
      envVar: 'X',
      fallback: 18,
      name: 'threshold',
      parsed: undefined,
      raw: undefined,
    })
    expect(entry.source).toBe('default')
    expect(entry.value).toBe('18')
    expect(value).toBe(18)
    expect(warning).toBeUndefined()
  })

  it('reports a set-but-unusable variable as invalid, never as default', () => {
    const { entry, value, warning } = resolveEntry({
      envVar: 'MEMBER_POLICY_MINIMUM_AGE_YEARS',
      fallback: 18,
      name: 'threshold',
      parsed: undefined,
      raw: 'eighteen',
    })
    expect(entry.source).toBe('invalid')
    expect(entry.value).toBe('18')
    expect(value).toBe(18)
    expect(warning?.message).toContain('eighteen')
    expect(warning?.message).toContain('18')
  })

  it('treats an empty value as unset', () => {
    for (const raw of ['', '   ']) {
      const { entry, value, warning } = resolveEntry({
        envVar: 'MEMBER_POLICY_MINIMUM_AGE_YEARS',
        fallback: 18,
        name: 'threshold',
        parsed: undefined,
        raw,
      })
      expect(entry).toEqual({
        envVar: 'MEMBER_POLICY_MINIMUM_AGE_YEARS',
        name: 'threshold',
        source: 'default',
        value: '18',
      })
      expect(value).toBe(18)
      expect(warning).toBeUndefined()
    }
  })

  it('truncates a long value rather than printing it whole', () => {
    const { warning } = resolveEntry({
      envVar: 'X',
      fallback: 'a',
      name: 'thing',
      parsed: undefined,
      raw: 'z'.repeat(200),
    })
    expect(warning!.message.length).toBeLessThan(120)
    expect(warning!.message).toContain('…')
  })
})

describe('scanForUnknownVars: the near-miss detector', () => {
  it('finds a misspelled variable and suggests the real one', () => {
    const warnings = scanForUnknownVars({
      env: { MEMBER_POLICY_RESTRICT_MINOR: 'false' },
      envPrefix: 'MEMBER_POLICY_',
      knownEnvVars: ['MEMBER_POLICY_RESTRICT_MINORS'],
    })
    expect(warnings).toHaveLength(1)
    expect(warnings[0]!.message).toContain(
      'MEMBER_POLICY_RESTRICT_MINOR is set',
    )
    expect(warnings[0]!.message).toContain(
      'Did you mean MEMBER_POLICY_RESTRICT_MINORS?',
    )
  })

  it('stays silent when every prefixed variable is known', () => {
    expect(
      scanForUnknownVars({
        env: { MEMBER_POLICY_RESTRICT_MINORS: 'true' },
        envPrefix: 'MEMBER_POLICY_',
        knownEnvVars: ['MEMBER_POLICY_RESTRICT_MINORS'],
      }),
    ).toEqual([])
  })

  it('ignores variables outside the prefix', () => {
    expect(
      scanForUnknownVars({
        env: { PATH: '/usr/bin', SOMETHING_ELSE: 'x' },
        envPrefix: 'MEMBER_POLICY_',
        knownEnvVars: ['MEMBER_POLICY_RESTRICT_MINORS'],
      }),
    ).toEqual([])
  })

  it('warns without a suggestion when nothing is close', () => {
    const warnings = scanForUnknownVars({
      env: { MEMBER_POLICY_ZZZZZZZZZZZZZZZZ: 'x' },
      envPrefix: 'MEMBER_POLICY_',
      knownEnvVars: ['MEMBER_POLICY_RESTRICT_MINORS'],
    })
    expect(warnings).toHaveLength(1)
    expect(warnings[0]!.message).not.toContain('Did you mean')
  })

  it('skips the scan entirely for a domain with no prefix', () => {
    expect(
      scanForUnknownVars({
        env: { FIELD_SOMETHING: 'x' },
        knownEnvVars: ['FIELD_ENCRYPTION_KEYS'],
      }),
    ).toEqual([])
  })
})

describe('redactSecrets: the backstop', () => {
  it('redacts a value containing real secret material', () => {
    const secret = 'k1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
    const [entry] = redactSecrets(
      [{ name: 'keys', source: 'env', value: secret }],
      {
        FIELD_ENCRYPTION_KEYS: secret,
      },
    )
    expect(entry!.value).toBe('«redacted»')
    expect(entry!.note).toContain('withheld')
  })

  it('leaves ordinary values alone', () => {
    const [entry] = redactSecrets(
      [{ name: 'threshold', source: 'env', value: '16' }],
      {
        FIELD_ENCRYPTION_KEYS: 'k1:AAAAAAAAAAAAAAAAAAAA',
      },
    )
    expect(entry!.value).toBe('16')
  })

  it('redacts a connection url that carries credentials, not a plain hostname', () => {
    const withCredentials = 'postgres://app:hunter2@db.example.org/pravaha'
    const [entry] = redactSecrets(
      [{ name: 'database', source: 'env', value: withCredentials }],
      { DATABASE_URL: withCredentials },
    )
    expect(entry!.value).toBe('«redacted»')
    const [assets] = redactSecrets(
      [
        {
          name: 'assets url',
          source: 'env',
          value: 'https://assets.example.org',
        },
      ],
      { ASSETS_URL: 'https://assets.example.org' },
    )
    expect(assets!.value).toBe('https://assets.example.org')
  })

  it('does not redact on a short coincidental match', () => {
    const [entry] = redactSecrets(
      [{ name: 'flag', source: 'env', value: 'true' }],
      {
        SOME_SECRET: 'true',
      },
    )
    expect(entry!.value).toBe('true')
  })
})

const domain = (overrides: Partial<ConfigDomain> = {}): ConfigDomain => ({
  domain: 'test',
  entries: [
    { envVar: 'A_ONE', name: 'one', source: 'env', value: 'yes' },
    { name: 'a-much-longer-name', source: 'default', value: 'no' },
  ],
  knownEnvVars: ['A_ONE'],
  warnings: [],
  ...overrides,
})

describe('formatConfigReport', () => {
  it('renders a heading and one line per entry', () => {
    const lines = formatConfigReport([domain()])
    expect(lines[0]).toBe('[config] test')
    expect(lines[1]).toContain('one')
    expect(lines[1]).toContain('env A_ONE')
    expect(lines[2]).toContain('default')
  })

  it('marks a chosen value differently from an inherited one', () => {
    const lines = formatConfigReport([domain()])
    expect(lines[1]).toMatch(/^\s+\*/)
    expect(lines[2]).toMatch(/^\s+-/)
  })

  it('labels an ignored value and does not claim it came from env', () => {
    const lines = formatConfigReport([
      domain({
        entries: [
          {
            envVar: 'A_ONE',
            name: 'one',
            note: 'ignored "nope"',
            source: 'invalid',
            value: 'fallback',
          },
        ],
      }),
    ])
    expect(lines[1]).toContain('IGNORED')
    expect(lines[1]).toContain('ignored "nope"')
    expect(lines[1]).not.toContain('env A_ONE')
  })

  it('appends the unknown-variable scan to a domain’s own warnings', () => {
    process.env.MEMBER_POLICY_RESTRICT_MINOR = 'false'
    try {
      const lines = formatConfigReport([
        domain({
          envPrefix: 'MEMBER_POLICY_',
          knownEnvVars: ['MEMBER_POLICY_RESTRICT_MINORS'],
        }),
      ])
      expect(lines.some((line) => line.includes('Did you mean'))).toBe(true)
    } finally {
      delete process.env.MEMBER_POLICY_RESTRICT_MINOR
    }
  })
})

describe('getConfigWarnings', () => {
  it('gathers a domain’s own warnings and the unknown-variable scan', () => {
    process.env.MEMBER_POLICY_RESTRICT_MINOR = 'false'
    try {
      const warnings = getConfigWarnings([
        domain({
          envPrefix: 'MEMBER_POLICY_',
          knownEnvVars: ['MEMBER_POLICY_RESTRICT_MINORS'],
          warnings: [{ message: 'own warning' }],
        }),
      ])
      expect(warnings.map((w) => w.message)).toEqual([
        'own warning',
        expect.stringContaining('Did you mean'),
      ])
    } finally {
      delete process.env.MEMBER_POLICY_RESTRICT_MINOR
    }
  })
})

describe('logEffectiveConfig', () => {
  it('emits one structured info per domain and one warn per warning', () => {
    const info: unknown[][] = []
    const warn: unknown[][] = []
    const logger = {
      info: (...args: unknown[]) => void info.push(args),
      warn: (...args: unknown[]) => void warn.push(args),
    }

    logEffectiveConfig(logger, [
      domain({
        entries: [
          { envVar: 'A_ONE', name: 'one', source: 'env', value: 'yes' },
          {
            envVar: 'A_TWO',
            name: 'two',
            note: 'set but empty',
            source: 'invalid',
            value: 'no',
          },
        ],
        warnings: [{ envVar: 'A_TWO', message: 'A_TWO is empty' }],
      }),
    ])

    expect(info).toEqual([
      [
        {
          config: 'test',
          entries: {
            one: { value: 'yes', source: 'env', envVar: 'A_ONE' },
            two: {
              value: 'no',
              source: 'invalid',
              envVar: 'A_TWO',
              note: 'set but empty',
            },
          },
        },
        'config: test',
      ],
    ])
    expect(warn).toEqual([
      [{ config: 'test', envVar: 'A_TWO' }, 'A_TWO is empty'],
    ])
  })

  it('redacts secret material before it reaches the log', () => {
    const secret = 'k1:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'
    process.env.TEST_SECRET_KEY = secret
    const info: unknown[][] = []
    try {
      logEffectiveConfig(
        { info: (...args: unknown[]) => void info.push(args), warn: () => {} },
        [domain({ entries: [{ name: 'keys', source: 'env', value: secret }] })],
      )
      const [payload] = info[0] as [
        { entries: Record<string, { value: string }> },
      ]
      expect(payload.entries.keys!.value).toBe('«redacted»')
    } finally {
      delete process.env.TEST_SECRET_KEY
    }
  })
})
