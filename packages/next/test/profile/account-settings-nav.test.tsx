import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AccountNavRegistration } from '@pravahaone/core/plugin'
import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { AccountSettingsNav } from '../../src/profile/account/account-settings-nav'

const current = vi.hoisted(() => ({
  user: null as null | { capabilities: string[]; email: string; id: number },
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/account',
}))

vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ isLoading: false, user: current.user }),
}))

const en = (await getProfileMessages('en')) as AbstractIntlMessages

const entries: AccountNavRegistration[] = [
  {
    href: '/account',
    label: 'profile.settingsNav.label',
    owner: 'profile',
    placement: ['account'],
  },
  {
    capability: 'example.desk',
    href: '/account/desk',
    label: 'profile.settingsNav.label',
    owner: 'example',
    placement: ['account'],
  },
]

const render = () =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AccountSettingsNav entries={entries} locale="en" />
    </NextIntlClientProvider>,
  )

describe('the account sidebar', () => {
  beforeEach(() => {
    current.user = null
  })

  it('leaves out an entry whose capability the member does not hold', () => {
    current.user = { capabilities: [], email: 'pat@example.com', id: 1 }

    const html = render()

    expect(html).toContain('href="/en/account"')
    expect(html).not.toContain('href="/en/account/desk"')
  })

  it('shows that entry to a member who holds the capability', () => {
    current.user = {
      capabilities: ['example.desk'],
      email: 'pat@example.com',
      id: 1,
    }

    expect(render()).toContain('href="/en/account/desk"')
  })

  it('leaves it out while the member is not known yet', () => {
    expect(render()).not.toContain('href="/en/account/desk"')
  })

  it('draws the phone drawer with the generated collapsible, closed at first', () => {
    const html = render()

    expect(html).toMatch(
      /<button[^>]*aria-expanded="false"[^>]*data-slot="collapsible-trigger"|<button[^>]*data-slot="collapsible-trigger"[^>]*aria-expanded="false"/,
    )
    expect(html).not.toContain('account-settings-nav-drawer')
  })
})
