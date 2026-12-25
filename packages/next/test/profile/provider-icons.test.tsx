// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { AccountSecurityPage } from '../../src/views/account/tabs'
import { LoginViewPage } from '../../src/views/auth/auth'

const site = vi.hoisted(() => ({
  providers: [] as Array<'apple' | 'google'>,
  ways: { emailCode: true, emailLink: true, passkey: true, password: true },
}))
/** The requests made; the auth client keeps the `fetch` it is loaded with. */
const requests = vi.hoisted(() => {
  const calls: Array<{ body: unknown; path: string }> = []
  globalThis.fetch = async (input, init) => {
    const { pathname } = new URL(
      input instanceof Request ? input.url : input,
      'http://localhost:3000',
    )
    calls.push({
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      path: pathname,
    })
    if (pathname.endsWith('/list-accounts')) return Response.json([])
    // The library reads the linked accounts of a signed-in user alone.
    if (pathname.endsWith('/get-session')) {
      return Response.json({ session: { id: 's1' }, user: { id: 'u1' } })
    }
    return Response.json(null)
  }
  return calls
})

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found')
  },
  useRouter: () => ({ push: () => undefined, replace: () => undefined }),
}))
vi.mock('next-intl/server', () => ({
  getMessages: async () => getProfileMessages('en'),
  getTranslations: async () => (key: string) => key,
}))
vi.mock('../../src/views/shared/site', () => ({
  createMetadataGenerator: () => async () => ({}),
  getContentServer: () => ({
    getCachedLegalDocumentSlug: () => async () => null,
  }),
  requireLocale: async () => 'en',
}))
vi.mock('@pravahaone/payload-profile/auth', () => ({
  getConfiguredSocialProviders: () => site.providers,
  getDefaultPostLoginPath: () => '/account',
  getSocialProviderDisableSignUp: () => ({}),
  isFirstNameRequiredOnSignup: () => false,
}))
vi.mock('@pravahaone/payload-profile/account', () => ({
  getMemberPolicy: () => ({ minimumAge: 16 }),
}))
vi.mock('@pravahaone/payload-profile/options', () => ({
  getProfileOptions: () => ({ signIn: site.ways }),
}))
vi.mock('../../src/profile/account/account-gate', () => ({
  AccountGate: ({ children }: { children: ReactNode }) => children,
  useAccountUser: () => ({
    refresh: async () => undefined,
    user: { id: 'u1', twoFactorEnabled: false },
  }),
}))

const messages = (await getProfileMessages('en')) as AbstractIntlMessages

/** A mark of the site's own, as a site's stylesheet looks for it. */
const providerIcons = {
  apple: () => <svg data-brand="apple" />,
  google: () => <svg data-brand="google" />,
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const draw = async (page: ReactNode) => {
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
          {page}
        </NextIntlClientProvider>
      </QueryClientProvider>,
    )
  })
  // The linked accounts are read after the first render.
  await act(async () => new Promise((resolve) => setTimeout(resolve, 50)))
}

const config = {} as never
type Icons = Parameters<typeof LoginViewPage>[0]['providerIcons']

const drawLogin = async (path: string, icons?: Icons) =>
  draw(
    await LoginViewPage({
      config,
      params: Promise.resolve({ locale: 'en', path }),
      providerIcons: icons,
    }),
  )
const drawSecurity = async (icons?: Icons) =>
  draw(
    await AccountSecurityPage({
      config,
      params: Promise.resolve({ locale: 'en' }),
      providerIcons: icons,
    }),
  )

const getButton = (text: string) =>
  [...container.querySelectorAll('button')].find((button) =>
    button.textContent?.includes(text),
  )
const getMarks = () =>
  [...container.querySelectorAll('[data-brand]')].map((mark) =>
    mark.getAttribute('data-brand'),
  )

describe('the icon a site names for a sign-in provider', () => {
  it.each(['sign-in', 'sign-up'])(
    'is directly inside the button on the %s screen',
    async (path) => {
      site.providers = ['google', 'apple']
      await drawLogin(path, providerIcons)

      expect(getMarks()).toEqual(['google', 'apple'])
      for (const brand of ['google', 'apple']) {
        expect(
          container.querySelector(
            `[data-slot='button'] > [data-brand='${brand}']`,
          ),
        ).not.toBeNull()
      }
      expect(getButton('Continue with Google')).toBeDefined()
      expect(getButton('Continue with Apple')).toBeDefined()
    },
  )

  it('is in the provider’s row of the linked accounts', async () => {
    site.providers = ['google', 'apple']
    await drawSecurity(providerIcons)

    expect(getMarks()).toEqual(['google', 'apple'])
    expect(
      container.querySelector('[data-slot="item-media"] > [data-brand]'),
    ).not.toBeNull()
    expect(container.textContent).toContain('Google')
  })

  it('replaces the icon of that provider alone', async () => {
    site.providers = ['google', 'apple']
    await drawLogin('sign-in', { google: providerIcons.google })

    expect(getMarks()).toEqual(['google'])
    expect(
      getButton('Continue with Apple')?.querySelector('svg'),
    ).not.toBeNull()
  })

  it('is not shown for a provider the site has off', async () => {
    site.providers = ['google']
    await drawLogin('sign-in', providerIcons)
    expect(getMarks()).toEqual(['google'])

    site.providers = []
    await drawLogin('sign-in', providerIcons)
    expect(getMarks()).toEqual([])
    expect(getButton('Continue with Google')).toBeUndefined()
    await drawSecurity(providerIcons)
    expect(getMarks()).toEqual([])
  })

  it('leaves the request of each button as it was', async () => {
    const press = async (text: string) => {
      requests.length = 0
      await act(async () => getButton(text)!.click())
      return requests.filter(({ body }) => body)
    }
    site.providers = ['google']

    await drawLogin('sign-in')
    const signIn = await press('Continue with Google')
    await drawSecurity()
    const link = await press('Link')
    expect(signIn).toHaveLength(1)
    expect(signIn[0]).toMatchObject({
      body: { provider: 'google' },
      path: '/api/auth/sign-in/social',
    })
    expect(link[0]).toMatchObject({
      body: { provider: 'google' },
      path: '/api/auth/link-social',
    })

    await drawLogin('sign-in', providerIcons)
    expect(await press('Continue with Google')).toEqual(signIn)
    await drawLogin('sign-up', providerIcons)
    expect(await press('Continue with Google')).toEqual(signIn)
    await drawSecurity(providerIcons)
    expect(await press('Link')).toEqual(link)
  })
})

describe('a site that names no icon', () => {
  it.each(['sign-in', 'sign-up'])(
    'keeps the library’s own on the %s screen',
    async (path) => {
      site.providers = ['google', 'apple']
      await drawLogin(path)

      expect(getMarks()).toEqual([])
      for (const name of ['Google', 'Apple']) {
        const button = getButton(`Continue with ${name}`)
        expect(button?.querySelectorAll(':scope > svg')).toHaveLength(1)
      }
    },
  )
})
