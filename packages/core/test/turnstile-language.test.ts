import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const { page, widget } = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '1x00000000000000000000AA'
  return {
    page: { defaultLocale: '', locale: '' },
    widget: vi.fn((_props: { options: { language?: string } }) => null),
  }
})
vi.mock('@marsidev/react-turnstile', () => ({ Turnstile: widget }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ locale: page.locale }),
}))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({ defaultLocale: page.defaultLocale }),
}))

const { Turnstile } = await import('../src/react/turnstile')

/** Returns the language the widget is given on a page of a site. */
const getLanguage = (locale: string, defaultLocale: string) => {
  Object.assign(page, { defaultLocale, locale })
  renderToStaticMarkup(createElement(Turnstile, { onToken: () => undefined }))
  return widget.mock.lastCall![0].options.language
}

it.each([
  ["the page's", 'hi', 'en', 'hi'],
  ["the page's, without a region Cloudflare lacks", 'pt-BR', 'en', 'pt'],
  ["the page's, for a region Cloudflare has", 'zh-TW', 'en', 'zh-tw'],
  ["the site's default, where Cloudflare lacks the page's", 'bn', 'de', 'de'],
  ["Cloudflare's own choice, where it lacks both", 'bn', 'te', undefined],
])('the bot check speaks %s', (_, locale, defaultLocale, language) => {
  expect(getLanguage(locale, defaultLocale)).toBe(language)
})
