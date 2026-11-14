import { createHash } from 'node:crypto'
import {
  test as base,
  expect,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test'

import { formatAdminURL } from 'payload/shared'

import { ADMIN_ROUTE } from '@/routes'

/**
 * A path in the staff panel wherever `routes.admin` puts it,
 * built as Payload builds its own links: `panel('/collections/users')`.
 */
export const panel = (path: '' | `/${string}` = '') =>
  formatAdminURL({ adminRoute: ADMIN_ROUTE, path })

/** A URL at or below `panel(path)`; the route needs no escaping in a pattern. */
export const atPanel = (path: '' | `/${string}` = '') =>
  new RegExp(`${panel(path)}(?:[/?#]|$)`)

/**
 * Browser console output the suite accepts; any other warning, error or
 * uncaught exception fails its test. The network failure is a 401 or 429 a
 * test provokes and asserts itself.
 */
const ACCEPTED: readonly RegExp[] = [
  /Failed to load resource: the server responded with a status of \d{3}/,
  /Download the React DevTools/,
  // Stripe.js's advice about its test environment, on every checkout that
  // reaches the card; a real Stripe.js error carries none of these prefixes.
  /You may test your Stripe\.js integration over HTTP/,
  /Origin trial controlled feature not enabled/,
  /^\[Stripe\.js\] /,
  // hCaptcha, inside Stripe's Payment Element, loads from hosts of its own
  // (a numbered subdomain among them) that some networks refuse or drop;
  // only those hosts' failures are accepted.
  /^Failed to load resource: net::ERR_\w+ {2}\(https:\/\/(?:[a-z0-9-]+\.)*hcaptcha\.com\//,
  // An avatar from Gravatar (the panel's and the account's) when the
  // network drops or refuses Gravatar: a picture missing, not the page's
  // failure. A status Gravatar answers is the first rule's.
  /^Failed to load resource: net::ERR_\w+ {2}\(https:\/\/(www\.)?gravatar\.com\/avatar\//,
  // Turnstile's challenge frame writes to the console wherever the widget
  // shows unstubbed; matched by that frame's address, not the page's.
  /  \(https:\/\/challenges\.cloudflare\.com\/cdn-cgi\/challenge-platform\/[^\s)]*\)$/,
  // Turnstile's script can post to its frame before the frame reaches
  // Cloudflare's origin; matched with that script's address.
  /^Failed to execute 'postMessage' on 'DOMWindow': The target origin provided \('https:\/\/challenges\.cloudflare\.com'\) does not match the recipient window's origin \('[^']+'\)\. {2}\(https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js[^\s)]*\)$/,
  // better-auth-ui logs each auth error it shows as a toast, which the
  // provoking spec asserts; any other line from the library still fails.
  /^\[Better Auth UI\] \w+: [A-Z_]+ {2}\(/,
  // The same toaster on a `/two-factor/*` 429, which the spec entering a
  // code in the browser waits out.
  /^\[Better Auth UI\] \w+: Too Many Requests {2}\(/,
  // `next/font` preloads every face (`fonts.ts`); Chrome reports one unused
  // three seconds after load, on a page left open. The site's files only.
  /^The resource https?:\/\/[^/]+\/_next\/static\/media\/[^\s]+\.woff2 was preloaded using link preload but not used within a few seconds from the window's load event\./,
]

type Entry = { kind: 'console' | 'pageerror'; text: string; url?: string }

/**
 * A private address per test, retry and repeat, so none spends another's
 * share of a limit Better Auth counts per address (`/update-user`).
 */
const addressOf = (testInfo: TestInfo) => {
  const [a, b, c] = createHash('sha256')
    .update(`${testInfo.testId}:${testInfo.retry}:${testInfo.repeatEachIndex}`)
    .digest()
  return `10.${a}.${b}.${c}`
}

/**
 * The suite's `test`, with a console guard on every page of the context:
 * import `test` and `expect` from here, or the guard is absent.
 */
export const test = base.extend<{
  clientAddress: string
  consoleGuard: void
}>({
  // `x-forwarded-for` on the site's `/api/auth` requests only: a custom
  // header on a third party's request makes it a CORS preflight. Contexts
  // a spec opens, and the `request` fixture, keep the host's address.
  clientAddress: [
    async ({ baseURL, context }, use, testInfo) => {
      const address = addressOf(testInfo)
      if (baseURL) {
        await context.route(new URL('/api/auth/**', baseURL).href, (route) =>
          route.continue({
            headers: {
              ...route.request().headers(),
              'x-forwarded-for': address,
            },
          }),
        )
      }
      await use(address)
    },
    { auto: true },
  ],
  consoleGuard: [
    async ({ context }, use, testInfo) => {
      const entries: Entry[] = []
      const watch = (page: Page) => {
        page.on('console', (message) => {
          const type = message.type()
          if (type !== 'warning' && type !== 'error') return
          entries.push({
            kind: 'console',
            text: message.text(),
            url: message.location().url,
          })
        })
        page.on('pageerror', (error) => {
          entries.push({ kind: 'pageerror', text: error.message })
        })
      }
      context.pages().forEach(watch)
      context.on('page', watch)

      await use()

      // A rule sees the printed line: the text's first line, then any URL.
      const line = (entry: Entry) =>
        `${entry.text.split('\n')[0]}${entry.url ? `  (${entry.url})` : ''}`
      const unexpected = entries.filter(
        (entry) => !ACCEPTED.some((rule) => rule.test(line(entry))),
      )
      if (unexpected.length && testInfo.status === testInfo.expectedStatus) {
        const lines = unexpected.map(
          (entry) => `  [${entry.kind}] ${line(entry)}`,
        )
        throw new Error(
          `The browser console reported ${unexpected.length} unexpected message${unexpected.length === 1 ? '' : 's'}:\n${lines.join('\n')}`,
        )
      }
    },
    { auto: true },
  ],
})

export { expect, type Locator, type Page }
