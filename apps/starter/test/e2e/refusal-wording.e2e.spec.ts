import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * A server names what it refused and the page words it. Adding an
 * address the account already holds is refused by
 * `/api/users/request-add-email` with an English sentence and the key
 * `profile.refusals.emailAlreadyYours`; the dialog shows that key's message
 * in the page's language and never the sentence.
 */
test.describe('what an endpoint refuses, in the visitor’s language', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a refusal reads in Spanish on a Spanish page, never in English', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    await page.goto('/es/account')
    await page
      .locator('[data-slot=card]', {
        has: page.getByRole('heading', {
          exact: true,
          name: 'Direcciones de correo electrónico',
        }),
      })
      .getByRole('button', { name: 'Añadir otra' })
      .click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox').fill(user.email)
    await dialog
      .getByRole('button', { name: 'Enviar enlace de confirmación' })
      .click()

    // `FormStatus` says it twice: the visible alert and a live region.
    await expect(dialog.locator('[data-slot=alert-description]')).toHaveText(
      'Esa dirección ya está en tu cuenta.',
    )
    await expect(dialog.getByText(/already on your account/i)).toHaveCount(0)
  })

  test('the answer carries the sentence for the log and the key for the page', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const response = await page.request.post('/api/users/request-add-email', {
      data: { newEmail: user.email },
    })

    expect(response.status()).toBe(400)
    expect(await response.json()).toEqual({
      errors: [
        {
          data: { refusal: { key: 'profile.refusals.emailAlreadyYours' } },
          message: 'That address is already on your account.',
          name: 'APIError',
        },
      ],
    })
  })
})
