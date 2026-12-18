import type { BrowserContext, Page } from '@playwright/test'

import { expect } from './test'

/**
 * Gives the page Chromium's virtual authenticator, which verifies the user
 * and answers every ceremony at once, with passkey autofill off so a button
 * is what signs in. The authenticator is the page's own: a passkey it holds
 * signs in on this page alone.
 */
export const addAuthenticator = async (context: BrowserContext, page: Page) => {
  await page.addInitScript(() => {
    if (window.PublicKeyCredential) {
      PublicKeyCredential.isConditionalMediationAvailable = async () => false
    }
  })
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      automaticPresenceSimulation: true,
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      protocol: 'ctap2',
      transport: 'internal',
    },
  })
}

/** Registers a passkey on the security tab, as a member does. */
export const addPasskey = async (page: Page) => {
  await page.goto('/en/account/security')
  await page.getByRole('button', { name: 'Add passkey', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('E2E key')
  await dialog.getByRole('button', { name: 'Add passkey', exact: true }).click()
  await expect(dialog).toBeHidden({ timeout: 20_000 })
  await expect(
    page.locator('#account-passkeys').getByText('E2E key'),
  ).toBeVisible()
}
