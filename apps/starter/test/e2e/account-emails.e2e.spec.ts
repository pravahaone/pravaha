import { createHash } from 'node:crypto'
import type { APIRequestContext } from '@playwright/test'

import {
  actionLinkIn,
  AuthFixtures,
  freshEmail,
  mailSink,
  tokenIn,
  type SunkMail,
} from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test, type Page } from './fixtures/test'

/**
 * Every path, anywhere in a JSON value, whose key names the revert
 * capability (`revertTokenHash`, `revertTokenExpiresAt`).
 */
const revertKeysIn = (value: unknown, path = '$'): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      revertKeysIn(item, `${path}[${index}]`),
    )
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => [
      ...(/^revertToken/.test(key) ? [`${path}.${key}`] : []),
      ...revertKeysIn(child, `${path}.${key}`),
    ])
  }
  return []
}

/**
 * Reads `url` with the member's cookies and asserts the body carries no
 * revert key at any depth and, when one is armed, not the token's value
 * either. Returns the parsed body.
 */
const expectNoRevertToken = async (
  request: APIRequestContext,
  url: string,
  armedToken?: string,
): Promise<unknown> => {
  const response = await request.get(url)
  expect(response.ok(), `${url}: ${response.status()}`).toBe(true)
  const text = await response.text()
  const body = JSON.parse(text) as unknown
  expect(revertKeysIn(body), `${url} carries the revert capability`).toEqual([])
  if (armedToken) expect(text).not.toContain(armedToken)
  return body
}

/**
 * The newest mail to `to`, written after the file `after` names, whose text
 * matches `pattern`. A signed-in member also receives notices of their own
 * (a new device, for one), so "the newest mail" alone is not the one the
 * step asked for.
 */
const mailMatching = async (
  to: string,
  after: string | undefined,
  pattern: RegExp,
  timeoutMs = 15_000,
): Promise<SunkMail> => {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const match = mailSink
      .all(to, after)
      .reverse()
      .find((mail) => pattern.test(mail.text))
    if (match) return match
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(
    `No mail to ${to} matching ${pattern} appeared in ${mailSink.dir()} within ${timeoutMs}ms.`,
  )
}

const ADD_EMAIL_LINK = /\/account\/add-email\?token=/
const REVERT_EMAIL_LINK = /\/account\/revert-email\?token=/
const VERIFY_EMAIL_LINK = /\/verify-email\?token=/

/** The row of the Profile tab's email list that shows `address`. */
const emailRow = (page: Page, address: string) =>
  page
    .locator('#account-emails')
    .getByRole('listitem')
    .filter({ hasText: address })

/** Opens a row's menu and picks `item`. */
const rowAction = async (page: Page, address: string, item: string) => {
  await page
    .locator('#account-emails')
    .getByRole('button', { name: `Actions for ${address}` })
    .click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** The account as stored, the revert tokens that every read leaves out included. */
const storedUser = async (id: number | string) => {
  const payload = await getPayloadClient()
  return payload.findByID({
    collection: 'users',
    id,
    overrideAccess: true,
    showHiddenFields: true,
  })
}

/**
 * The email addresses on the Profile tab of the account page. A member
 * adds a second address and it is listed as Unverified until the link
 * mailed to it is opened and confirmed on its page; that adds the address
 * as a verified, non-primary row. Making that address primary asks for the password,
 * moves the sign-in address and mails the old one a revert link, as any
 * change of the sign-in address does. The old, now non-primary, address
 * cannot be removed while that link is live. Changing the primary to an address the account never held
 * arms a revert link and mails it to the old address; opening that link
 * and confirming puts the old address back as primary, once, removes the
 * new one and signs everyone out. The member's
 * own reads, `/api/users/me` and the `/api/users/:id` the email list reads,
 * never carry the revert token, including while one is armed.
 *
 * Changing the primary to a new address has no control on the page; that
 * step posts to `/api/users/request-email-change` with the member's
 * session, as the endpoint's only caller would, and sends the verification
 * link's token on over HTTP, as its page's button does. The revert itself
 * is driven on its page.
 */
test.describe('email addresses on the account page', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    test.skip(
      !mailSink.dir(),
      'MAIL_SINK_DIR is unset: set it and restart the dev server. A skip is not a pass.',
    )
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a member adds an address by its link and makes it primary, and the old one stays while its undo link is live', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const second = freshEmail()

    await expectNoRevertToken(page.request, '/api/users/me')

    await page.goto('/en/account')
    await expect(
      page.getByRole('heading', { name: 'Email addresses' }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      emailRow(page, user.email).getByText('Primary', { exact: true }),
    ).toBeVisible()

    // Ask for the address to be added.
    await page
      .locator('#account-emails')
      .getByRole('button', { name: 'Add another' })
      .click()
    const dialog = page.getByRole('dialog')
    await expect(
      dialog.getByRole('heading', { name: 'Add an email address' }),
    ).toBeVisible()
    await dialog.getByLabel('Email address').fill(second)
    await dialog.getByRole('button', { name: 'Send confirmation link' }).click()
    await expect(
      dialog.getByRole('heading', { name: 'Check your inbox' }),
    ).toBeVisible()
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(dialog).toBeHidden()

    // Listed while the link is out, and not yet an address of the account.
    const pending = emailRow(page, second)
    await expect(pending.getByText('Unverified', { exact: true })).toBeVisible()
    await expect(pending.getByText(/^Link expires /)).toBeVisible()
    expect(
      (await storedUser(user.id)).emails?.map((row) => row.address),
    ).toEqual([user.email])

    // The link arrives at the new address; its page says who asked, and
    // adds the address once the button is pressed, never on opening.
    const confirmation = await mailMatching(second, undefined, ADD_EMAIL_LINK)
    const confirmToken = tokenIn(actionLinkIn(confirmation.text))
    await page.goto(
      `/en/account/add-email?token=${encodeURIComponent(confirmToken)}`,
    )
    await expect(
      page.getByRole('heading', { name: 'Confirm this email address' }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByText(`asked to add ${second} as one of its addresses.`),
    ).toBeVisible({ timeout: 20_000 })
    expect(
      (await storedUser(user.id)).emails?.map((row) => row.address),
    ).toEqual([user.email])
    await page.getByRole('button', { name: 'Yes, add this address' }).click()
    await expect(
      page.getByText(
        'Done. This email address has been added to your account.',
      ),
    ).toBeVisible({ timeout: 20_000 })
    await page.getByRole('link', { name: 'Go to your account' }).click()
    await expect(page).toHaveURL(/\/en\/account$/)

    const added = emailRow(page, second)
    await expect(added.getByText('Verified', { exact: true })).toBeVisible({
      timeout: 20_000,
    })
    await expect(added.getByText('Unverified', { exact: true })).toHaveCount(0)
    await expect(added.getByText('Primary', { exact: true })).toHaveCount(0)
    await expect(
      emailRow(page, user.email).getByText('Primary', { exact: true }),
    ).toBeVisible()

    // Make it primary, which takes the password and mails the old address
    // a revert link.
    const beforePromote = mailSink.latestFor(user.email)?.file
    await rowAction(page, second, 'Make primary')
    const promoteDialog = page.getByRole('dialog')
    await promoteDialog.getByLabel('Password').fill(user.password)
    await promoteDialog.getByRole('button', { name: 'Make primary' }).click()
    await expect(
      page.locator('[data-slot=alert-description]', {
        hasText: `${second} is now your primary email.`,
      }),
    ).toBeVisible()
    await expect(
      emailRow(page, second).getByText('Primary', { exact: true }),
    ).toBeVisible()
    await expect(
      emailRow(page, user.email).getByText('Primary', { exact: true }),
    ).toHaveCount(0)

    const promoted = await storedUser(user.id)
    expect(promoted.email).toBe(second)
    expect(
      promoted.emails?.find((row) => row.address === user.email)
        ?.revertTokenHash,
    ).toBeTruthy()
    await expect
      .poll(
        () =>
          mailSink
            .all(user.email, beforePromote)
            .filter((mail) => REVERT_EMAIL_LINK.test(mail.text)).length,
      )
      .toBe(1)

    // The old address holds the undo link, so it cannot be removed yet.
    await rowAction(page, user.email, 'Remove')
    await expect(
      page.locator('[data-slot=alert-description]', {
        hasText:
          'That address was sent a link to undo your recent email change. It stays on your account until that link expires.',
      }),
    ).toBeVisible()
    await expect(emailRow(page, user.email)).toHaveCount(1)

    await page.reload()
    await expect(
      emailRow(page, second).getByText('Primary', { exact: true }),
    ).toBeVisible({
      timeout: 20_000,
    })
    await expect(emailRow(page, user.email)).toHaveCount(1)
    expect(
      (await storedUser(user.id)).emails?.map((row) => row.address).sort(),
    ).toEqual([user.email, second].sort())

    await expectNoRevertToken(page.request, '/api/users/me')
  })

  test('a change to a new primary address is undone from the link mailed to the old one', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const next = freshEmail()

    await expectNoRevertToken(page.request, '/api/users/me')

    // No control on the page starts this change: the endpoint is driven
    // with the member's session.
    const beforeChange = mailSink.latestFor(user.email)?.file
    const requested = await page.request.post(
      '/api/users/request-email-change',
      { data: { newEmail: next, password: user.password } },
    )
    expect(requested.ok(), await requested.text()).toBe(true)

    const verification = await mailMatching(next, undefined, VERIFY_EMAIL_LINK)
    // The mail opens the page that asks first; its button sends the token
    // on to Better Auth's route. The 302 alone, bounded: the page it points
    // at is not under test.
    const asked = new URL(actionLinkIn(verification.text))
    expect(asked.pathname).toMatch(/\/auth\/verify-email$/)
    const verified = await page.request.get(
      `/api/auth/verify-email${asked.search}`,
      { maxRedirects: 0, timeout: 30_000 },
    )
    expect(verified.status()).toBe(302)

    // The new address is primary, and the old row holds the armed token's hash.
    const changed = await storedUser(user.id)
    expect(changed.email).toBe(next)
    const armed = changed.emails?.find((row) => row.address === user.email)
    expect(armed?.isPrimary).toBe(false)
    expect(armed?.revertTokenHash).toBeTruthy()
    const armedToken = armed!.revertTokenHash!

    // The member's own reads never hand the token back, while it is armed.
    await expectNoRevertToken(page.request, '/api/users/me', armedToken)
    await expectNoRevertToken(
      page.request,
      `/api/users/${user.id}?depth=0`,
      armedToken,
    )

    await page.goto('/en/account')
    await expect(
      emailRow(page, next).getByText('Primary', { exact: true }),
    ).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      emailRow(page, user.email).getByText('Primary', { exact: true }),
    ).toHaveCount(0)

    // The old address receives the revert link.
    const notice = await mailMatching(
      user.email,
      beforeChange,
      REVERT_EMAIL_LINK,
    )
    const revertToken = tokenIn(actionLinkIn(notice.text))
    expect(createHash('sha256').update(revertToken).digest('hex')).toBe(
      armedToken,
    )

    const revertPath = `/en/account/revert-email?token=${encodeURIComponent(revertToken)}`
    await page.goto(revertPath)
    await expect(
      page.getByRole('heading', { name: 'Undo an email address change' }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByText(/^Undo the recent email address change on this account\?/),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Yes, undo this change' }).click()
    await expect(
      page.getByText('Done. The previous email address is back in place.'),
    ).toBeVisible({ timeout: 20_000 })

    const reverted = await storedUser(user.id)
    expect(reverted.email).toBe(user.email)
    const restored = reverted.emails?.find((row) => row.address === user.email)
    expect(restored?.isPrimary).toBe(true)
    expect(restored?.revertTokenHash ?? null).toBeNull()
    // The address that took over is gone, and so is every session.
    expect(reverted.emails?.map((row) => row.address)).toEqual([user.email])
    const me = (await expectNoRevertToken(page.request, '/api/users/me')) as {
      user?: unknown
    }
    expect(me.user ?? null).toBeNull()

    // The link works once.
    await page.goto(revertPath)
    await page.getByRole('button', { name: 'Yes, undo this change' }).click()
    await expect(page.getByText(/^That link is no longer valid\./)).toBeVisible(
      { timeout: 20_000 },
    )
  })
})
