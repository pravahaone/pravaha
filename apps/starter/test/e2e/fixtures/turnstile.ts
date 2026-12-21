import type { Page } from '@playwright/test'

/**
 * Cloudflare's dummy token, which the always-pass test secret the
 * Playwright-started server verifies with accepts (see the config).
 */
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX'

const SCRIPT = /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/

/** The attribute a widget's container carries once the page has its token. */
const ISSUED = 'data-stub-turnstile-issued'

/**
 * Stands in for Cloudflare's widget script on this page, so a form showing
 * the `Turnstile` widget can be sent: a real site key on `localhost` in a
 * headless browser yields no token, and the page's guard would stop every
 * submit. A widget gets the dummy token at once, and again after a reset,
 * as Cloudflare's runs its challenge again; what is proved is the page's
 * wiring (the token in `x-captcha-response`, the honeypot empty, the widget
 * reset after the attempt) against the server's guard. Cloudflare's script
 * is not the platform's to test. Without a site key built in, nothing loads
 * the script and this does nothing. `delayMs` holds the script back, as a
 * slow connection does.
 */
export const stubTurnstile = async (
  page: Page,
  { delayMs = 0 }: { delayMs?: number } = {},
): Promise<void> => {
  await page.route(SCRIPT, async (route) => {
    const onload = new URL(route.request().url()).searchParams.get('onload')
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs))
    await route.fulfill({
      body: `
        (function () {
          var token = ${JSON.stringify(DUMMY_TOKEN)};
          var n = 0;
          var callbacks = {};
          var containers = {};
          var element = function (id) {
            var c = containers[id];
            return typeof c === 'string' ? document.querySelector(c) : c;
          };
          // The mark follows the token by two frames, so the page has
          // rendered with it by the time a test sees the mark.
          var issue = function (id) {
            var el = element(id);
            if (el) el.removeAttribute(${JSON.stringify(ISSUED)});
            setTimeout(function () {
              if (typeof callbacks[id] !== 'function') return;
              callbacks[id](token);
              requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                  var el = element(id);
                  if (el) el.setAttribute(${JSON.stringify(ISSUED)}, '');
                });
              });
            }, 0);
          };
          window.turnstile = {
            execute: function () {},
            getResponse: function () { return token; },
            isExpired: function () { return false; },
            ready: function (cb) { cb(); },
            remove: function (id) {
              delete callbacks[id];
              delete containers[id];
            },
            render: function (container, options) {
              var id = 'stub-turnstile-' + (n += 1);
              callbacks[id] = options && options.callback;
              containers[id] = container;
              issue(id);
              return id;
            },
            reset: function (id) {
              Object.keys(callbacks).forEach(function (key) {
                if (key === id || !(id in callbacks)) issue(key);
              });
            },
          };
          var cb = ${JSON.stringify(onload)};
          if (cb && typeof window[cb] === 'function') window[cb]();
        })();
      `,
      contentType: 'application/javascript',
      status: 200,
    })
  })
}

/**
 * Waits until the page holds a token from the stand-in, where the page has
 * a widget: with no site key built in it has none, and this returns at
 * once. A form that lets a press through without a token stops the send
 * and says so; call this before the press that sends such a form.
 */
export const turnstileIssued = async (page: Page): Promise<void> => {
  // The widget's container, by the id `@marsidev/react-turnstile` gives it.
  if ((await page.locator('#cf-turnstile').count()) === 0) return
  await page.locator(`[${ISSUED}]`).first().waitFor({ state: 'attached' })
}
