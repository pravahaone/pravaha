// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'
import { getSubscriptionMessages } from '@pravahaone/payload-subscription/messages'

const reader = vi.hoisted(() => ({
  current: { isLoading: false, user: null as null | { id: number } },
}))
const subscribe = vi.hoisted(() =>
  vi.fn(async (_input: object) => ({ ok: true, status: 200 })),
)
vi.mock('next/navigation', () => ({
  useParams: () => ({ locale: 'es' }),
  usePathname: () => '/es/news',
}))
vi.mock('@pravahaone/payload-subscription/api', () => ({ subscribe }))
vi.mock('@pravahaone/payload-profile/client/react', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@pravahaone/payload-profile/client/react')
  >()),
  useCurrentUser: () => reader.current,
}))

const { NewsletterSignupForm } =
  await import('../../src/subscription/signup-form')

const messages = {
  ...(await getProfileMessages('es')),
  ...(await getSubscriptionMessages('es')),
} as AbstractIntlMessages
const { refusals, signup } = (
  messages as unknown as {
    subscription: Record<'refusals' | 'signup', Record<string, string>>
  }
).subscription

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
  reader.current = { isLoading: false, user: null }
})

const render = (props: { requireAccount?: boolean }) =>
  act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
          <NewsletterSignupForm
            locale="es"
            tags={[{ name: 'Noticias', slug: 'news' }]}
            {...props}
          />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    )
  })

describe('the signup form of a site that requires an account', () => {
  it('shows a visitor the way to sign in and back, and no address field', async () => {
    await render({ requireAccount: true })
    expect(container.querySelector('form')).toBeNull()
    expect(container.textContent).toContain(refusals.signInRequired)
    const link = container.querySelector('a')!
    const url = new URL(link.getAttribute('href')!, 'https://example.org')
    expect(url.pathname).toMatch(/^\/es\//)
    expect(url.searchParams.get('redirectTo')).toBe('/es/news')
  })

  it('shows a signed-in member the form', async () => {
    reader.current = { isLoading: false, user: { id: 1 } }
    await render({ requireAccount: true })
    expect(container.querySelector('input[type="email"]')).not.toBeNull()
  })

  it('says to sign in where the session ended before the form was sent', async () => {
    reader.current = { isLoading: false, user: { id: 1 } }
    subscribe.mockResolvedValue({ ok: false, status: 401 })
    await render({ requireAccount: true })
    await act(async () => {
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(container.textContent).toContain(refusals.signInRequired)
    expect(container.textContent).not.toContain(signup.done)
  })
})

it('the signup form of any other site is there for a visitor', async () => {
  await render({})
  expect(container.querySelector('input[type="email"]')).not.toBeNull()
})

it('two forms on one page each name their own fields', async () => {
  const form = (
    <NewsletterSignupForm
      locale="es"
      tags={[
        { name: 'Noticias', slug: 'news' },
        { name: 'Eventos', slug: 'events' },
      ]}
    />
  )
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
          {form}
          {form}
        </NextIntlClientProvider>
      </QueryClientProvider>,
    )
  })
  const ids = [...container.querySelectorAll('form [id]')].map(({ id }) => id)
  expect(new Set(ids).size).toBe(ids.length)
})
