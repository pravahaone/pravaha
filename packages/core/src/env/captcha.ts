import { isThisMachine } from './get-server-url'
import { parseEnvBoolean } from './parsers'

/**
 * The variable a site sets to run a production build without a captcha, on
 * purpose.
 */
export const NO_CAPTCHA_VAR = 'ALLOW_NO_CAPTCHA'

/**
 * Stops a production build or start whose forms would take any answer: no
 * secret, unless `ALLOW_NO_CAPTCHA=true` says the site runs without a
 * captcha on purpose, or one of Cloudflare's test secrets. A site whose
 * address is this machine's is allowed, since end-to-end tests run against
 * a production build with a test secret.
 */
export const assertCaptchaInProduction = (
  origins: readonly string[],
  secretKey: string | undefined,
  testSecret: boolean,
): void => {
  if (process.env.NODE_ENV !== 'production') return
  const site = origins[0] ?? ''
  if (isThisMachine(site)) return
  if (testSecret) {
    throw new Error(
      `TURNSTILE_SECRET_KEY is a Cloudflare test secret in a production build whose address (${site || 'unset'}) is not this machine, so every form takes any answer. Set the site's own secret.`,
    )
  }
  if (!secretKey && parseEnvBoolean(process.env[NO_CAPTCHA_VAR]) !== true) {
    throw new Error(
      `TURNSTILE_SECRET_KEY is unset in a production build, so sign-up and the forms a visitor sends are open to bots. Set it, or set ${NO_CAPTCHA_VAR}=true to run without a captcha on purpose.`,
    )
  }
}
