// @vitest-environment happy-dom
import { act } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'
import { COLOR_SCHEME_STORAGE_KEY } from '@pravahaone/theme'
import { ColorSchemeProvider } from '@pravahaone/theme/react'

import { LanguageMenu } from '../../src/profile/preferences/language-menu'
import { SchemeMenu } from '../../src/profile/preferences/scheme-menu'

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/events',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

const messages = (await getProfileMessages('en')) as AbstractIntlMessages

const TWO = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
] as never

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
  vi.restoreAllMocks()
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

const mount = async (node: React.ReactNode, scheme?: 'all' | 'dark') => {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <ColorSchemeProvider scheme={scheme}>{node}</ColorSchemeProvider>
      </NextIntlClientProvider>,
    )
  })
}

const open = async (name: RegExp) => {
  const trigger = [...document.querySelectorAll('button')].find((button) =>
    name.test(button.getAttribute('aria-label') || button.textContent || ''),
  )
  expect(trigger, String(name)).toBeDefined()
  await act(async () => {
    trigger!.click()
  })
  return trigger!
}

describe('the language control', () => {
  it('is not drawn on a site with one language', async () => {
    await mount(<LanguageMenu locales={[{ code: 'en', label: 'English' }]} />)
    // The provider's own script is all there is.
    expect(container.querySelector(':not(script)')).toBeNull()
  })

  it('names the page’s language in its own name, and offers each language as a link in that language', async () => {
    await mount(<LanguageMenu locales={TWO} />)
    const trigger = await open(/English/)
    // "Language", then the name the trigger shows.
    expect(trigger.textContent).toBe('Language English')
    expect(trigger.querySelector('[lang="en"]')?.textContent).toBe('English')

    const links = [
      ...document.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'),
    ]
    expect(
      links.map((link) => [
        link.tagName,
        link.getAttribute('href'),
        link.getAttribute('hreflang'),
        link.getAttribute('lang'),
        link.getAttribute('aria-current'),
      ]),
    ).toEqual([
      ['A', '/en/events', 'en', 'en', 'true'],
      ['A', '/es/events', 'es', 'es', null],
    ])
  })

  it('saves nothing and sets no cookie when a language is picked', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    await mount(<LanguageMenu locales={TWO} />)
    await open(/English/)
    const spanish = document.querySelector<HTMLAnchorElement>(
      '[role="menuitem"][lang="es"]',
    )!
    await act(async () => {
      spanish.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      )
    })
    expect(fetch).not.toHaveBeenCalled()
    expect(document.cookie).not.toMatch(/NEXT_LOCALE/)
    expect(window.sessionStorage.length).toBe(0)
  })
})

describe('the light or dark control', () => {
  it('is not drawn where the site allows one scheme', async () => {
    await mount(<SchemeMenu />, 'dark')
    expect(container.querySelector(':not(script)')).toBeNull()
  })

  it('offers system, light and dark, and keeps a choice on the device alone', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    await mount(<SchemeMenu />, 'all')
    await open(/Theme/)
    const radios = [
      ...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    ]
    expect(radios.map((radio) => radio.textContent)).toEqual([
      'System',
      'Light',
      'Dark',
    ])
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true')
    await act(async () => {
      radios[2]!.click()
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY)).toBe('dark')
    expect(fetch).not.toHaveBeenCalled()
  })
})
