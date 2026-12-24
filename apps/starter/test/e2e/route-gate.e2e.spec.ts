import { expect, test } from './fixtures/test'

/**
 * The signed-in-only areas are gated before the page is served: a visitor
 * with no session cookie is sent to sign in, and back to where they were
 * going, query and all. The pages a link from an email lands on are under
 * `/auth`, open to a browser that is not signed in. A cookie that is present
 * but no longer a session passes the proxy, which reads no database, and
 * meets the page's own gate, which sends them back to the page, without
 * its query.
 */
test.describe('the route gate', () => {
  test('sends a visitor with no session to sign in and back', async ({
    page,
  }) => {
    await page.goto('/en/account/registrations?event=42')
    await expect(page).toHaveURL(
      /\/en\/login\/sign-in\?redirectTo=%2Fen%2Faccount%2Fregistrations%3Fevent%3D42$/,
    )

    await page.goto('/es/account')
    await expect(page).toHaveURL(
      /\/es\/login\/sign-in\?redirectTo=%2Fes%2Faccount$/,
    )
  })

  test('leaves the email-link pages and the public site open', async ({
    page,
  }) => {
    for (const path of [
      '/en/auth/add-email',
      '/en/auth/revert-email',
      '/en/auth/merge/confirm',
      '/en/auth/invitation',
      '/en/auth/which-address',
      '/en/auth/delete-account/confirm',
      '/en/store',
      '/en/donation/donate',
    ]) {
      await page.goto(path)
      await expect(page, path).toHaveURL(new RegExp(`${path}$`))
    }
  })

  test('meets a lapsed session with the page’s own gate', async ({
    baseURL,
    context,
    page,
  }) => {
    await context.addCookies([
      {
        name: 'better-auth.session_token',
        url: baseURL!,
        value: 'lapsed.session',
      },
    ])
    await page.goto('/en/account')
    await expect(page).toHaveURL(/\/en\/account$/)
    await expect(
      page.getByText('You need to be signed in to see this page.'),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByRole('link', { name: 'Sign in', exact: true }),
    ).toHaveAttribute('href', '/en/login/sign-in?redirectTo=%2Fen%2Faccount')
  })

  test('returns a lapsed session to the tab it asked for', async ({
    baseURL,
    context,
    page,
  }) => {
    await context.addCookies([
      {
        name: 'better-auth.session_token',
        url: baseURL!,
        value: 'lapsed.session',
      },
    ])
    await page.goto('/en/account/registrations?event=42')
    await expect(
      page.getByRole('link', { name: 'Sign in', exact: true }),
    ).toHaveAttribute(
      'href',
      '/en/login/sign-in?redirectTo=%2Fen%2Faccount%2Fregistrations',
    )
  })
})
