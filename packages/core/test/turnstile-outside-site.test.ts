import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const { widget } = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '1x00000000000000000000AA'
  return {
    widget: vi.fn((_props: { options: { language?: string } }) => null),
  }
})
vi.mock('@marsidev/react-turnstile', () => ({ Turnstile: widget }))

const { Turnstile } = await import('../src/react/turnstile')

it("the bot check renders outside the site's providers, in the language Cloudflare chooses", () => {
  renderToStaticMarkup(createElement(Turnstile, { onToken: () => undefined }))
  expect(widget).toHaveBeenCalledOnce()
  expect(widget.mock.lastCall![0].options.language).toBeUndefined()
})
