import type { BrowserContext, Page } from '@playwright/test'

import {
  actionLinkIn,
  mailSink,
  postTwoFactor,
  secretFromSetupKey,
  type AuthFixtures,
} from './auth'

/**
 * Joins as `email` on the sign-up by emailed link's screen, so the account
 * never has a password, and leaves the page signed in.
 */
export const joinByLink = async (page: Page, email: string) => {
  await page.goto('/en/login/link-sign-up')
  await page.waitForLoadState('networkidle')
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page
    .getByRole('checkbox', { name: /I am at least 16 years old and accept/ })
    .check()
  await page
    .getByRole('button', { name: 'Email me a sign-up link', exact: true })
    .click()
  const joined = await mailSink.waitFor(email)
  await page.goto(actionLinkIn(joined.text))
}

/**
 * Turns on an authenticator app for the member signed in on `context`, who
 * has no password, through Better Auth's own routes: the Security tab
 * offers the app only to an account with a password. Returns the secret.
 */
export const addAppWithoutPassword = async (
  context: BrowserContext,
  auth: AuthFixtures,
): Promise<string> => {
  const enabled = await postTwoFactor(
    context.request,
    '/api/auth/two-factor/enable',
    {},
  )
  if (!enabled.ok()) {
    throw new Error(`Enabling the app failed (${enabled.status()})`)
  }
  const { totpURI } = (await enabled.json()) as { totpURI: string }
  const secret = secretFromSetupKey(
    new URL(totpURI).searchParams.get('secret') ?? '',
  )
  const verified = await postTwoFactor(
    context.request,
    '/api/auth/two-factor/verify-totp',
    { code: await auth.totpCode(secret) },
  )
  if (!verified.ok()) {
    throw new Error(`Confirming the app failed (${verified.status()})`)
  }
  return secret
}
