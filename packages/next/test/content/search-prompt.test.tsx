// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SiteProvider } from '@pravahaone/payload-content/client/react'
import { getContentMessages } from '@pravahaone/payload-content/messages'

import { SiteHeader } from '../../src/content/site/header'

/** The words in the search box before anything is typed. */

vi.mock('next/navigation', async (load) => ({
  ...(await load<object>()),
  useParams: () => ({ locale: 'en' }),
  usePathname: () => '/en',
  useRouter: () => ({ push: () => {} }),
}))

const messages = await getContentMessages('en')
const own = (messages as { content: { search: { prompt: string } } }).content
  .search.prompt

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

/** Draws the header, opens its search box, and returns the box. */
const openSearch = async (searchPrompt?: React.ReactNode) => {
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <SiteProvider
          site={{
            defaultLocale: 'en',
            locales: [{ code: 'en', label: 'English' }],
          }}
        >
          <NextIntlClientProvider
            locale="en"
            messages={messages as never}
            timeZone="UTC"
          >
            <SiteHeader
              data={{} as never}
              locale="en"
              logo="Site"
              searchPrompt={searchPrompt}
            />
          </NextIntlClientProvider>
        </SiteProvider>
      </QueryClientProvider>,
    )
  })
  await act(async () => {
    container.querySelector<HTMLButtonElement>('[aria-keyshortcuts]')!.click()
  })
  return document.querySelector('[role="dialog"]')!
}

/** Types into the search box as a person does. */
const type = async (box: Element, text: string) =>
  act(async () => {
    const input = box.querySelector('input')!
    // The prototype's setter, so React sees the change as typed.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })

describe('the search box before anything is typed', () => {
  it('says the module’s words where the site gives none', async () => {
    expect((await openSearch()).textContent).toContain(own)
  })

  it('says the site’s words in their place, until something is typed', async () => {
    const words = 'Try “opening hours”'
    const box = await openSearch(<em>{words}</em>)
    expect(box.textContent).toContain(words)
    expect(box.textContent).not.toContain(own)

    await type(box, 'h')
    expect(box.textContent).not.toContain(words)
  })
})
