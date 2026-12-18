import { describe, expect, it } from 'vitest'

import {
  buildAuthPlugins,
  type AuthScreen,
} from '../../src/profile/auth-ui/auth-ui-provider'
import { LinkSignUpView } from '../../src/profile/auth-ui/link-sign-up-view'
import { SecondStepView } from '../../src/profile/auth-ui/second-step-view'

const screen = (over: Partial<AuthScreen> = {}): AuthScreen => ({
  botCheck: false,
  links: { minimumAge: 16, privacyHref: null, termsHref: null },
  secondSteps: undefined,
  signUp: false,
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
