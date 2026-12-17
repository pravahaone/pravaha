import { runInNewContext } from 'node:vm'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { FormBlock } from '../../src/content/blocks/form/form-block'
import { HOLD_FORMS_WITHOUT_METHOD } from '../../src/views/site/hold-forms-without-method'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () =>
    Object.assign((key: string) => key, { rich: (key: string) => key }),
}))

vi.mock('@pravahaone/core/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pravahaone/core/react')>()),
  Turnstile: () => null,
  turnstileEnabled: false,
  useCurrentUser: () => ({ user: null }),
}))

vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({ slugMap: { formSubmissions: 'form-submissions' } }),
}))

// The HTML the browser has before the page hydrates.
const contactForm = () =>
  renderToStaticMarkup(
    <FormBlock
      enableIntro={false}
      form={
        {
          confirmationType: 'message',
          fields: [{ blockType: 'email', name: 'email', label: 'Email' }],
          id: 'contact',
          submitButtonLabel: 'Send',
        } as never
      }
    />,
  )

/** Runs the guard against a stand-in document and returns its listener. */
const guard = () => {
  class Form {
    constructor(private readonly attributes: Record<string, string> = {}) {}
    hasAttribute(name: string) {
      return name in this.attributes
    }
  }
  const listeners = new Map<string, (event: unknown) => void>()
  const document = {
    addEventListener: (type: string, handle: (event: unknown) => void) => {
      listeners.set(type, handle)
    },
    removeEventListener: (type: string) => {
      listeners.delete(type)
    },
  }
  runInNewContext(HOLD_FORMS_WITHOUT_METHOD, {
    document,
    HTMLFormElement: Form,
  })
  const submit = (target: unknown) => {
    const preventDefault = vi.fn()
    listeners.get('submit')?.({ preventDefault, target })
    return preventDefault.mock.calls.length > 0
  }
  return { Form, submit }
}

describe('a form sent before the page hydrates', () => {
  it('posts a form block, and leaves its button on', () => {
    const html = contactForm()
    expect(html.match(/<form[^>]*>/)?.[0]).toContain('method="post"')
    const button = html.match(/<button[^>]*type="submit"[^>]*>/)?.[0]
    expect(button).not.toMatch(/ disabled(="")?[ >]/)
  })

  it('is not sent by the browser where the form names neither method nor action', () => {
    const { Form, submit } = guard()
    expect(submit(new Form())).toBe(true)
    expect(submit(new Form({ method: 'post' }))).toBe(false)
    expect(submit(new Form({ method: 'get' }))).toBe(false)
  })

  it('is left to the browser where the form names an action', () => {
    const { Form, submit } = guard()
    expect(submit(new Form({ action: '/en/search' }))).toBe(false)
  })
})
