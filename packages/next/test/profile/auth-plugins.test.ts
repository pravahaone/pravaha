import { describe, expect, it } from 'vitest'

import { getLibraryStrings } from '@pravahaone/payload-profile/lib'

import {
  buildAuthPlugins,
  type AuthScreen,
} from '../../src/profile/auth-ui/auth-ui-provider'
import { LinkSignUpView } from '../../src/profile/auth-ui/link-sign-up-view'
import { EVERY_WAY_IN } from '../../src/profile/auth-ui/profile-auth-options'
import { SecondStepView } from '../../src/profile/auth-ui/second-step-view'

const screen = (over: Partial<AuthScreen> = {}): AuthScreen => ({
  botCheck: false,
  links: { minimumAge: 16, privacyHref: null, termsHref: null },
  secondSteps: undefined,
  signUp: false,
  ways: EVERY_WAY_IN,
  ...over,
})

type Plugin = ReturnType<typeof buildAuthPlugins>[number] & {
  authButtons?: unknown[]
  backupCodes?: boolean
  captchaComponent?: unknown
  viewPaths?: { auth?: Record<string, string> }
  views?: { auth?: Record<string, unknown> }
}

const plugins = (over?: Partial<AuthScreen>) =>
  buildAuthPlugins(screen(over)) as Plugin[]

/** The view the library draws at `path`: the first plugin's that has one. */
const viewAt = (path: string, list = plugins()) => {
  for (const plugin of list) {
    const paths = plugin.viewPaths?.auth ?? {}
    const key = Object.keys(paths).find((each) => paths[each] === path)
    const view = key && plugin.views?.auth?.[key]
    if (view) return view
  }
  return undefined
}

describe("the project's plugin among the library's", () => {
  it('draws the second-step page, ahead of the library two-factor plugin', () => {
    const ids = plugins().map(({ id }) => id)
    expect(ids.indexOf('pravahaProfile')).toBeLessThan(ids.indexOf('twoFactor'))
    expect(viewAt('two-factor')).toBe(SecondStepView)
  })

  it('draws the sign-up by emailed link at its own path', () => {
    expect(viewAt('link-sign-up')).toBe(LinkSignUpView)
  })

  it('leaves every other view to the library', () => {
    expect(viewAt('magic-link')).not.toBe(undefined)
    expect(viewAt('magic-link')).not.toBe(LinkSignUpView)
  })
})

describe('the bot check on the library screens', () => {
  const hasBotCheck = (over: Partial<AuthScreen>) =>
    plugins(over).some((plugin) => Boolean(plugin.captchaComponent))

  it('is drawn on no screen the server asks none of', () => {
    expect(hasBotCheck({ botCheck: false })).toBe(false)
  })

  it('is one plugin part where it is asked, so the library draws one', () => {
    expect(
      plugins({ botCheck: true }).filter(
        (plugin) => 'captchaComponent' in plugin,
      ).length,
    ).toBe(1)
  })
})

describe('the passwordless buttons', () => {
  const buttons = (over: Partial<AuthScreen>, id: string) =>
    plugins(over).find((plugin) => plugin.id === id)?.authButtons?.length ?? 0

  it('are left off the sign-up form, which keeps the one line to the link sign-up', () => {
    expect(buttons({ signUp: true }, 'magicLink')).toBe(0)
    expect(buttons({ signUp: true }, 'emailOtp')).toBe(0)
    expect(buttons({ signUp: true }, 'pravahaProfile')).toBe(1)
  })

  it('stay on the sign-in screens', () => {
    expect(buttons({}, 'magicLink')).toBeGreaterThan(0)
    expect(buttons({}, 'emailOtp')).toBeGreaterThan(0)
  })
})

describe('the backup code switch of the challenge', () => {
  const backupCodes = (over: Partial<AuthScreen>) =>
    plugins(over).find((plugin) => plugin.id === 'twoFactor')?.backupCodes

  it('follows what the server says of the account', () => {
    expect(
      backupCodes({ secondSteps: { backupCodes: false, methods: ['otp'] } }),
    ).toBe(false)
    expect(
      backupCodes({ secondSteps: { backupCodes: true, methods: ['totp'] } }),
    ).toBe(true)
  })

  it('is the library own choice where the server has not answered', () => {
    expect(backupCodes({ secondSteps: undefined })).toBe(
      backupCodes({ secondSteps: null }),
    )
  })
})

describe('the ways in the site turned on', () => {
  const KEYS = ['password', 'emailLink', 'emailCode', 'passkey'] as const
  const EVERY = Array.from(
    { length: 16 },
    (_, bits) =>
      Object.fromEntries(
        KEYS.map((key, at) => [key, Boolean(bits & (1 << at))]),
      ) as AuthScreen['ways'],
  )

  it('are the only ones whose library plugin is loaded, in all sixteen settings', () => {
    for (const ways of EVERY) {
      const ids = plugins({ ways }).map(({ id }) => id)
      const where = JSON.stringify(ways)
      expect(ids.includes('magicLink'), where).toBe(ways.emailLink)
      expect(ids.includes('emailOtp'), where).toBe(ways.emailCode)
      expect(ids.includes('passkey'), where).toBe(ways.passkey)
      // The project's plugin and the second step are on every site.
      expect(ids.slice(0, 1), where).toEqual(['pravahaProfile'])
      expect(ids.includes('twoFactor'), where).toBe(true)
    }
  })

  it('put the line to joining last, only where passwords are off and the emailed link on', () => {
    for (const ways of EVERY) {
      const ids = plugins({ ways }).map(({ id }) => id)
      const at = ids.indexOf('pravahaProfileJoinLine')
      expect(at, JSON.stringify(ways)).toBe(
        !ways.password && ways.emailLink ? ids.length - 1 : -1,
      )
    }
  })

  it('keep the sign-up by emailed link only while the emailed link is on', () => {
    const off = plugins({ ways: { ...EVERY_WAY_IN, emailLink: false } })
    expect(viewAt('link-sign-up', off)).toBe(undefined)
    expect(viewAt('magic-link', off)).toBe(undefined)
    expect(viewAt('two-factor', off)).toBe(SecondStepView)
  })
})

describe("the library's strings the locale check asks for", () => {
  it('cover every library plugin the screens load that has strings, in all sixteen settings', () => {
    for (let bits = 0; bits < 16; bits += 1) {
      const ways = {
        emailCode: Boolean(bits & 1),
        emailLink: Boolean(bits & 2),
        passkey: Boolean(bits & 4),
        password: Boolean(bits & 8),
      }
      const loaded = (
        plugins({ ways }) as { id: string; localization?: object }[]
      )
        .filter(({ localization }) => Object.keys(localization ?? {}).length)
        .map(({ id }) => id)
        .sort()
      expect(
        Object.keys(getLibraryStrings(ways).plugins).sort(),
        JSON.stringify(ways),
      ).toEqual(loaded)
    }
  })
})
