// @vitest-environment happy-dom
import { act } from 'react'
import { createTranslator, NextIntlClientProvider } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'

import type { CalendarKind } from '../../src/content/listing/build-calendar-links'
import { SubscribeMenu } from '../../src/content/listing/subscribe-menu'
import { AgendaView } from '../../src/content/listing/views/agenda'
import { MonthView } from '../../src/content/listing/views/month'

const messages = {
  ...(await getContentMessages('en')),
  ...(await getReservationMessages('en')),
} as never

vi.mock('next-intl/server', () => ({
  getTimeZone: async () => 'UTC',
  getTranslations: async ({ namespace }: { namespace: string }) =>
    createTranslator({ locale: 'en', messages, namespace } as never),
}))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({ country: 'US' }),
}))

const links = {
  google: 'https://calendar.google.com/calendar/r?cid=x',
  https: 'https://site.example/api/events/calendar.ics?locale=en',
  outlookPersonal: 'https://outlook.live.com/calendar/0/addfromweb?url=x',
  outlookWork: 'https://outlook.office.com/calendar/0/addfromweb?url=x',
  webcal: 'webcal://site.example/api/events/calendar.ics?locale=en',
}

const inMessages = (children: React.ReactNode) => (
  <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
    {children}
  </NextIntlClientProvider>
)

describe('the menu that subscribes to a calendar', () => {
  let container: HTMLDivElement
  let root: Root
  const writeText = vi.fn<(text: string) => Promise<void>>()

  const settle = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
  const press = async (key: string) => {
    await act(async () => {
      const target = document.activeElement!
      const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key,
      })
      target.dispatchEvent(event)
      // A browser turns Enter on a button into a click; happy-dom does not.
      if (
        key === 'Enter' &&
        target instanceof HTMLButtonElement &&
        !event.defaultPrevented
      ) {
        target.click()
      }
    })
    await settle()
  }
  const items = () => [
    ...document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ]
  const copyItem = () => items().at(-1)!

  beforeEach(async () => {
    ;(
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
    writeText.mockReset()
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
      userAgent: navigator.userAgent,
    })
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () =>
      root.render(inMessages(<SubscribeMenu links={links} />)),
    )
    container.querySelector('button')!.focus()
    await press('Enter')
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('opens on its first item, moves by the arrows and returns to the button on Escape', async () => {
    expect(items().map((item) => item.getAttribute('href'))).toEqual([
      links.webcal,
      links.google,
      null,
    ])
    expect(document.activeElement).toBe(items()[0])
    await press('ArrowDown')
    expect(document.activeElement).toBe(items()[1])
    expect(items()[1]!.textContent).toContain('On a computer only')
    await press('Escape')
    expect(items()).toEqual([])
    expect(document.activeElement).toBe(container.querySelector('button'))
  })

  it('names the calendar programs a site chooses, and always the address to copy', async () => {
    const names = async (calendars: readonly CalendarKind[]) => {
      await act(async () =>
        root.render(
          inMessages(<SubscribeMenu calendars={calendars} links={links} />),
        ),
      )
      return items().map((item) => item.textContent)
    }
    expect(
      await names(['apple', 'google', 'outlookPersonal', 'outlookWork']),
    ).toEqual([
      'Apple Calendar',
      'Google CalendarOn a computer only',
      'Outlook (personal)',
      'Outlook (work or school)',
      'Copy link',
    ])
    expect(await names(['outlookWork'])).toEqual([
      'Outlook (work or school)',
      'Copy link',
    ])
    expect(items()[0]!.getAttribute('href')).toBe(links.outlookWork)
  })

  it('copies the feed’s address, says so and stays open', async () => {
    writeText.mockResolvedValue()
    const status = container.querySelector('[role="status"]')!
    expect(status.textContent).toBe('')
    await act(async () => copyItem().click())
    expect(writeText).toHaveBeenCalledWith(links.https)
    expect(copyItem().textContent).toBe('Link copied')
    expect(status.textContent).toBe('Link copied')
  })

  it('shows the address to select where the browser refuses to copy it', async () => {
    writeText.mockRejectedValue(new Error('refused'))
    await act(async () => copyItem().click())
    const alert = container.querySelector('[role="alert"]')!
    expect(alert.textContent).toBe(`Copy this link: ${links.https}`)
    expect(copyItem().textContent).toBe('Copy link')
  })
})

describe('a calendar with nothing to come', () => {
  const props = { calendarLinks: links, items: [], locale: 'en' } as never

  it.each([
    ['agenda', async () => AgendaView(props)],
    [
      'month',
      async () => (
        <MonthView {...(props as object as Parameters<typeof MonthView>[0])} />
      ),
    ],
  ])(
    'says so and still offers the calendar in the %s view',
    async (_, draw) => {
      const html = renderToStaticMarkup(inMessages(await draw()))
      expect(html).toContain('No upcoming events.')
      expect(html).toContain('Subscribe to the calendar')
      expect(html).not.toContain('role="grid"')
    },
  )
})
