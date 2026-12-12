import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  isTestCaptchaSecret,
  turnstileCaptcha,
  verifyCaptcha,
} from '../src/captcha'

// Two behaviors here are deliberate and counter-intuitive enough that a future
// edit could "simplify" either into a security hole:
//
//   - the ACTION check, without which a token minted on the login page verifies
//     against the subscribe endpoint;
//   - FAILING CLOSED when siteverify is unreachable.

const SECRET = 'test-secret'

const mockSiteverify = (body: unknown, init?: { ok?: boolean }) => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: init?.ok ?? true,
    json: async () => body,
  })

  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('verifyCaptcha', () => {
  it('accepts a valid token for the expected action', async () => {
    mockSiteverify({ success: true, action: 'subscribe' })

    await expect(verifyCaptcha('tok', 'subscribe', SECRET)).resolves.toEqual({
      ok: true,
      skipped: false,
    })
  })

  it('⚠️ REJECTS a token minted for a different action', async () => {
    // Turnstile scopes tokens to the SITE KEY, not to a form. Without this
    // check a bot solves whichever challenge on the site is cheapest and
    // replays it here. Cloudflare echoes the action back precisely so it can be
    // compared.
    mockSiteverify({ success: true, action: 'auth' })

    await expect(verifyCaptcha('tok', 'subscribe', SECRET)).resolves.toEqual({
      ok: false,
      reason: 'action-mismatch',
    })
  })

  it('rejects a token minted on a host the site does not answer at', async () => {
    mockSiteverify({
      action: 'subscribe',
      hostname: 'elsewhere.example',
      success: true,
    })

    await expect(
      verifyCaptcha('tok', 'subscribe', SECRET, ['site.example']),
    ).resolves.toEqual({ ok: false, reason: 'hostname-mismatch' })

    mockSiteverify({
      action: 'subscribe',
      hostname: 'site.example',
      success: true,
    })
    await expect(
      verifyCaptcha('tok', 'subscribe', SECRET, ['site.example']),
    ).resolves.toEqual({ ok: true, skipped: false })
  })

  it('does not compare the action under one of Cloudflare’s test secrets', async () => {
    // A token verified against a test secret carries no action; the whole
    // verification is a stand-in there, so the action check stands down.
    mockSiteverify({ success: true })

    await expect(
      verifyCaptcha('tok', 'subscribe', '1x0000000000000000000000000000000AA'),
    ).resolves.toEqual({
      ok: true,
      skipped: false,
    })
  })

  it('⚠️ FAILS CLOSED when siteverify is unreachable', async () => {
    // Failing open during a Cloudflare outage hands bots an endpoint that SENDS
    // EMAIL, and blocklisting outlives the outage. Failing closed loses signups
    // a visitor can retry.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))

    await expect(verifyCaptcha('tok', 'subscribe', SECRET)).resolves.toEqual({
      ok: false,
      reason: 'verification-unavailable',
    })
  })

  it('reports the provider error codes on failure', async () => {
    // `timeout-or-duplicate` is the common one and is not an attack - tokens
    // are single use, so a second submit lands here. Surfacing the code is what
    // makes that diagnosable rather than a mystery.
    mockSiteverify({ success: false, 'error-codes': ['timeout-or-duplicate'] })

    await expect(verifyCaptcha('tok', 'subscribe', SECRET)).resolves.toEqual({
      ok: false,
      reason: 'timeout-or-duplicate',
    })
  })

  it('rejects a missing token rather than skipping the check', async () => {
    const fetchMock = mockSiteverify({ success: true, action: 'subscribe' })

    await expect(verifyCaptcha('', 'subscribe', SECRET)).resolves.toEqual({
      ok: false,
      reason: 'missing-token',
    })
    await expect(verifyCaptcha(null, 'subscribe', SECRET)).resolves.toEqual({
      ok: false,
      reason: 'missing-token',
    })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('skips entirely when no secret is configured', async () => {
    // Local development without a Cloudflare account has to work. Mirrors
    // profile's `buildPlugins()` (`auth/options.ts`), and the two must agree:
    // a server enforcing what no widget can satisfy is worse than neither.
    const fetchMock = mockSiteverify({ success: true })

    await expect(verifyCaptcha(null, 'subscribe', undefined)).resolves.toEqual({
      ok: true,
      skipped: true,
    })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts the token and secret form-encoded, and never in the URL', async () => {
    const fetchMock = mockSiteverify({ success: true, action: 'subscribe' })

    await verifyCaptcha('tok', 'subscribe', SECRET)

    const [url, init] = fetchMock.mock.calls[0]!

    expect(String(url)).not.toContain('tok')
    expect(init.method).toBe('POST')
    expect(String(init.body)).toContain('response=tok')
  })
})

describe('isTestCaptchaSecret', () => {
  it('knows only Cloudflare’s three test secrets', () => {
    expect(isTestCaptchaSecret('1x0000000000000000000000000000000AA')).toBe(
      true,
    )
    expect(isTestCaptchaSecret('3x0000000000000000000000000000000AA')).toBe(
      true,
    )
    expect(isTestCaptchaSecret('0x4AAAAAAAreal-looking-secret')).toBe(false)
    expect(isTestCaptchaSecret(undefined)).toBe(false)
  })
})

describe('turnstileCaptcha', () => {
  it('gives every plugin nothing where no secret is set', () => {
    expect(turnstileCaptcha({ origins: [], secretKey: ' ' })).toEqual({})
  })

  it('gives profile Better Auth’s options and the others a check, on the site’s hosts', async () => {
    const { auth, verify } = turnstileCaptcha({
      origins: ['https://site.example'],
      secretKey: SECRET,
    })
    expect(auth).toEqual({
      allowedHostnames: ['site.example'],
      expectedAction: 'auth',
      provider: 'cloudflare-turnstile',
      secretKey: SECRET,
    })
    mockSiteverify({
      action: 'register',
      hostname: 'elsewhere.example',
      success: true,
    })
    await expect(verify!('tok', 'register')).resolves.toEqual({
      ok: false,
      reason: 'hostname-mismatch',
    })
  })

  it('asks for no action or host under a test secret', () => {
    expect(
      turnstileCaptcha({
        origins: ['https://site.example'],
        secretKey: '1x0000000000000000000000000000000AA',
      }).auth,
    ).toEqual({
      provider: 'cloudflare-turnstile',
      secretKey: '1x0000000000000000000000000000000AA',
    })
  })
})

describe('a production build', () => {
  const site = ['https://example.com']

  it('refuses to start without a secret, unless the site runs without one on purpose', () => {
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(() =>
        turnstileCaptcha({ origins: site, secretKey: undefined }),
      ).toThrow(/ALLOW_NO_CAPTCHA/)
      vi.stubEnv('ALLOW_NO_CAPTCHA', 'true')
      expect(turnstileCaptcha({ origins: site, secretKey: undefined })).toEqual(
        {},
      )
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('refuses a test secret, except where the site is this machine', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('ALLOW_NO_CAPTCHA', 'true')
    try {
      const secretKey = '1x0000000000000000000000000000000AA'
      expect(() => turnstileCaptcha({ origins: site, secretKey })).toThrow(
        /test secret/,
      )
      expect(
        turnstileCaptcha({ origins: ['http://localhost:3000'], secretKey })
          .verify,
      ).toBeDefined()
      expect(
        turnstileCaptcha({ origins: site, secretKey: SECRET }).verify,
      ).toBeDefined()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
