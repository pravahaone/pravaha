// @vitest-environment happy-dom
import { act } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { FormBlock } from '../../src/content/blocks/form/form-block'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@pravahaone/core/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pravahaone/core/react')>()),
  Turnstile: () => null,
  turnstileEnabled: false,
  useCurrentUser: () => ({ user: null }),
}))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({ slugMap: { formSubmissions: 'form-submissions' } }),
}))
const submitForm = vi.hoisted(() => vi.fn(async () => ({ ok: true })))
vi.mock('@pravahaone/payload-content/api', () => ({ submitForm }))

const en = (await getContentMessages('en')) as AbstractIntlMessages

/**
 * A form block's select field: it starts on the option the editor set as
 * its default, or on none, and sends that value unless the visitor changes it.
 */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  submitForm.mockClear()
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

/**
 * Returns what a form with one select field shows, and the answers it sends
 * untouched.
 */
const sendUntouched = async (defaultValue?: string) => {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <FormBlock
          enableIntro={false}
          form={
            {
              confirmationType: 'message',
              fields: [
                {
                  blockType: 'select',
                  defaultValue,
                  label: 'What is this about?',
                  name: 'topic',
                  options: [
                    { label: 'A book', value: 'books' },
                    { label: 'Something else', value: 'other' },
                  ],
                },
              ],
              id: 'contact',
              submitButtonLabel: 'Send',
            } as never
          }
        />
      </NextIntlClientProvider>,
    )
  })
  const shown = container.querySelector('form')!.textContent
  await act(async () => {
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(submitForm).toHaveBeenCalledTimes(1)
  const { data } = (
    submitForm.mock.calls[0] as unknown as [{ data: unknown }]
  )[0]
  return { data, shown }
}

describe('a select field in a form block', () => {
  it('starts on the option the editor set as its default', async () => {
    const { data, shown } = await sendUntouched('other')
    expect(data).toMatchObject({ topic: 'other' })
    expect(shown).toContain('Something else')
  })

  it('starts on no option where the editor set none', async () => {
    const { data, shown } = await sendUntouched()
    expect(data).toMatchObject({ topic: '' })
    expect(shown).not.toContain('Something else')
  })

  it('starts on no option where the default is no option’s value', async () => {
    // An option's label typed as the default, or the value of an option
    // since removed: either would be sent, and refused by the server.
    const { data, shown } = await sendUntouched('Something else')
    expect(data).toMatchObject({ topic: '' })
    expect(shown).not.toContain('Something else')
  })
})
