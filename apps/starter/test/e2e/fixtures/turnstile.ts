import type { Page } from '@playwright/test'

/**
 * Cloudflare's dummy token, which the always-pass test secret the
 * Playwright-started server verifies with accepts (see the config).
 */
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX'

const SCRIPT = /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/

/**
 * Stands in for Cloudflare's widget script on this page, so a form showing
 * the `Turnstile` widget can be sent: a real site key on `localhost` in a
 * headless browser yields no token, and the page's guard would stop every
 * submit. The widget library's calls get the dummy token at once; what is
 * proved is the page's wiring (the token in `x-captcha-response`, the
 * honeypot empty, the widget reset after the attempt) against the server's
 * guard. Cloudflare's script is not the platform's to test. Without a site
 * key built in, nothing loads the script and this does nothing.
 */
export const stubTurnstile = async (page: Page): Promise<void> => {
  await page.route(SCRIPT, (route) => {
    const onload = new URL(route.request().url()).searchParams.get('onload')
    void route.fulfill({
      body: `
        (function () {
          var token = ${JSON.stringify(DUMMY_TOKEN)};
          var n = 0;
          window.turnstile = {
            execute: function () {},
            getResponse: function () { return token; },
            isExpired: function () { return false; },
            ready: function (cb) { cb(); },
            remove: function () {},
            render: function (container, options) {
              var id = 'stub-turnstile-' + (n += 1);
              setTimeout(function () {
                if (options && typeof options.callback === 'function') options.callback(token);
              }, 0);
              return id;
            },
            reset: function () {},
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
