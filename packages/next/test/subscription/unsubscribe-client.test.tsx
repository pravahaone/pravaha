// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getSubscriptionMessages } from '@pravahaone/payload-subscription/messages'

import { UnsubscribeClient } from '../../src/subscription/unsubscribe-client'

const unsubscribe = vi.hoisted(() =>
  vi.fn(async (_input: { tag?: null | string; token: string }) => {}),
)

vi.mock('@pravahaone/payload-subscription/api', () => ({ unsubscribe }))

const messages = {
  en: (await getSubscriptionMessages('en')) as AbstractIntlMessages,
  es: (await getSubscriptionMessages('es')) as AbstractIntlMessages,
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  unsubscribe.mockClear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

/** Mounts the page as a browser opens it: effects run, nothing is pressed. */
const open = async ({
  locale = 'en',
  tag = null,
  token = 'a-token',
}: {
  locale?: 'en' | 'es'
  tag?: null | string
  token?: null | string
} = {}) => {
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <UnsubscribeClient locale={locale} tag={tag} token={token} />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    )
  })
}

/** Presses a button and lets the query client settle what it sent. */
const press = async (element: HTMLButtonElement) => {
  await act(async () => {
    element.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

const button = (name: string): HTMLButtonElement | undefined =>
  [...container.querySelectorAll('button')].find(
    (element) => element.textContent === name,
  )

describe('the page an unsubscribe link opens', () => {
  it('changes nothing on load, so a mail scanner that runs scripts unsubscribes nobody', async () => {
    await open()

    expect(unsubscribe).not.toHaveBeenCalled()
    expect(container.textContent).not.toContain('You have been unsubscribed')
    expect(button('Unsubscribe')?.disabled).toBe(false)
  })

  it('unsubscribes from everything when the button is pressed', async () => {
    await open()
    await press(button('Unsubscribe')!)

    expect(unsubscribe).toHaveBeenCalledTimes(1)
    expect(unsubscribe.mock.calls[0]![0]).toEqual({
      tag: null,
      token: 'a-token',
    })
    expect(container.textContent).toContain(
      'You have been unsubscribed. We are sorry to see you go.',
    )
    expect(button('Unsubscribe')).toBeUndefined()
  })

  it("leaves only the link's topic when the link names one", async () => {
    await open({ tag: '7' })
    await press(button('Unsubscribe')!)

    expect(unsubscribe.mock.calls[0]![0]).toEqual({
      tag: '7',
      token: 'a-token',
    })
    expect(container.textContent).toContain(
      'You have been unsubscribed from that mailing.',
    )
  })

  it("reads in the link's language", async () => {
    await open({ locale: 'es' })

    expect(unsubscribe).not.toHaveBeenCalled()
    await press(button('Darse de baja')!)

    expect(container.textContent).toContain('Se ha dado de baja.')
  })

  it('offers no button to a link without a token', async () => {
    await open({ token: null })

    expect(unsubscribe).not.toHaveBeenCalled()
    expect(container.querySelector('button')).toBeNull()
  })

  it('does not say the reader is unsubscribed when the link has no token', async () => {
    await open({ token: null })

    expect(container.textContent).not.toContain('You have been unsubscribed')
    expect(container.textContent).toContain('This link is not complete')
    expect(container.querySelector('button')).toBeNull()
  })

  it('does not say the reader is unsubscribed when the request fails', async () => {
    unsubscribe.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await open()
    await press(button('Unsubscribe')!)

    expect(container.textContent).not.toContain('You have been unsubscribed')
    expect(container.textContent).toContain('you are still subscribed')
    await press(button('Unsubscribe')!)
    expect(unsubscribe).toHaveBeenCalledTimes(2)
    expect(container.textContent).toContain('You have been unsubscribed')
  })
})
