import {
  actionLinkIn,
  AuthFixtures,
  freshEmail,
  mailSink,
  type TestUser,
} from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import {
  dress,
  expectSound,
  SIZES,
  tabTo,
  turn,
  VIEWS,
} from './fixtures/screens'
import { expect, test, type Page } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

const EFFECT = 'If you continue, you will be signed in on this device.'
const OTHERWISE =
  'If you did not ask for this, do nothing. You can close this page and nothing will change.'
const INVALID =
  'That link is no longer valid. It may have expired. You can ask for a new one from the site.'

const yes = (page: Page) =>
  page.getByRole('button', { name: 'Yes, sign me in', exact: true })

/** Who the site says is signed in on this page's browser. */
const signedInAs = async (page: Page): Promise<string | undefined> => {
  const answer = await page.request.get('/api/users/me')
  const { user } = (await answer.json()) as { user?: { email?: string } }
  return user?.email
}

/**
 * The page a sign-in mail opens. The mail's link signs nobody in: the page
 * says what the link does and waits for a press, so a mail scanner that
 * fetches the link leaves it for the member.
 */
test.describe('the page a sign-in mail opens', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    test.skip(!mailSink.dir(), 'needs the mail sink')
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  /** Asks for a link as the sign-in screens do, and returns the one mailed. */
  const linkFor = async (page: Page, member: TestUser): Promise<string> => {
    const marker = mailSink.latestFor(member.email)?.file
    const asked = await page.request.post('/api/auth/sign-in/magic-link', {
      data: { callbackURL: '/en/account', email: member.email },
    })
    expect(asked.ok()).toBe(true)
    const mail = await mailSink.waitFor(member.email, { after: marker })
    return actionLinkIn(mail.text)
  }

  test('is where the mail leads, and a scanner that fetches the link twice spends nothing', async ({
    page,
    playwright,
  }) => {
    const member = await auth.createUser()
    const link = await linkFor(page, member)
    expect(new URL(link).pathname).toBe('/en/auth/sign-in-link')

    // A scanner: no cookies, and it follows every redirect.
    const scanner = await playwright.request.newContext()
    for (let fetched = 0; fetched < 2; fetched += 1) {
      const answer = await scanner.get(link)
      expect(answer.status()).toBe(200)
      expect(new URL(answer.url()).pathname).toBe('/en/auth/sign-in-link')
      expect(await answer.text()).toContain('Yes, sign me in')
    }
    const { cookies } = await scanner.storageState()
    expect(cookies.filter(({ name }) => name.includes('session'))).toEqual([])
    await scanner.dispose()

    // The member's own press still signs in.
    await page.goto(link)
    expect(await signedInAs(page)).toBeUndefined()
    await yes(page).click()
    await expect(page).toHaveURL(/\/en\/account$/)
    expect(await signedInAs(page)).toBe(member.email)

    // Used, the link says so and offers nothing to press.
    await page.goto(link)
    await expect(page.getByText(INVALID)).toBeVisible()
    await expect(yes(page)).toHaveCount(0)
  })

  test('says who asked to sign in, in every size and look, and the press is made by keyboard', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    const member = await auth.createUser()
    const link = await linkFor(page, member)

    for (const { look, name, size } of VIEWS) {
      await test.step(name, async () => {
        await dress(page, size, look)
        await page.goto(link)
        await turn(page, look)
        await expect(
          page.getByRole('heading', { level: 1, name: 'Sign in' }),
        ).toBeVisible()
        await expect(
          page.getByText(`You asked to sign in with ${member.email}.`),
        ).toBeVisible()
        await expect(page.getByText(EFFECT)).toBeVisible()
        await expect(page.getByText(OTHERWISE)).toBeVisible()
        await expect(yes(page)).toBeVisible()
        await expectSound(page, name)
        await testInfo.attach(name, {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        })
      })
    }

    await dress(page, VIEWS[0]!.size, VIEWS[0]!.look)
    await page.goto(link)
    await tabTo(
      page,
      () => yes(page).evaluate((button) => button === document.activeElement),
      'the button',
    )
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/en\/account$/)
    expect(await signedInAs(page)).toBe(member.email)
  })

  test('says who asked to sign up, for an address with no account, and the press joins', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    const email = freshEmail()
    await stubTurnstile(page)
    await page.goto('/en/login/link-sign-up?redirectTo=%2Fen%2Faccount')
    await page.getByRole('textbox', { name: 'Email' }).fill(email)
    await page
      .getByRole('checkbox', { name: /I am at least 16 years old and accept/ })
      .check()
    await page
      .getByRole('button', { name: 'Email me a sign-up link', exact: true })
      .click()
    const link = actionLinkIn((await mailSink.waitFor(email)).text)

    for (const { look, name, size } of VIEWS) {
      await test.step(name, async () => {
        await dress(page, size, look)
        await page.goto(link)
        await turn(page, look)
        await expect(
          page.getByText(`You asked to sign up with ${email}.`),
        ).toBeVisible()
        await expect(page.getByText(EFFECT)).toBeVisible()
        await expect(yes(page)).toBeVisible()
        await expectSound(page, name)
        await testInfo.attach(name, {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        })
      })
    }

    await yes(page).click()
    await expect(page).toHaveURL(/\/en\/account$/)
    expect(await signedInAs(page)).toBe(email)

    // Not created by the fixture, so removed here.
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
  })

  for (const { look, name, size } of VIEWS) {
    test(`says a link that is not live is no longer valid, with the way back, ${name}`, async ({
      page,
    }) => {
      await dress(page, size, look)
      for (const query of ['?token=not-a-link', '']) {
        await page.goto(`/en/auth/sign-in-link${query}`)
        await turn(page, look)
        await expect(page.getByText(INVALID)).toBeVisible()
        await expect(yes(page)).toHaveCount(0)
        await expect(
          page.getByRole('link', { name: 'Back to the site' }),
        ).toHaveAttribute('href', '/en')
        await expectSound(page, name)
      }
    })
  }

  test('an account the link may not open is told so after the press, and the link is spent', async ({
    context,
    page,
  }) => {
    const member = await auth.createUser()
    await auth.signIn(context, member)
    await auth.enableTotp(context, member)
    await context.clearCookies()
    const link = await linkFor(page, member)

    await page.goto(link)
    await expect(
      page.getByText(`You asked to sign in with ${member.email}.`),
    ).toBeVisible()
    await yes(page).click()
    // The page cannot know before the press: what such an account gets
    // from a link is the server's rule, told on the sign-in problem page.
    await expect(page).toHaveURL(
      /\/en\/auth\/error\?error=SIGN_IN_NEEDS_TWO_FACTORS$/,
    )
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign-in problem' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Back to sign in' }),
    ).toBeVisible()
    expect(await signedInAs(page)).toBeUndefined()

    await page.goto(link)
    await expect(page.getByText(INVALID)).toBeVisible()
  })

  for (const size of SIZES) {
    test(`is in the member's language where the mail is, ${size.width} wide`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      const member = await auth.createUser()
      const marker = mailSink.latestFor(member.email)?.file
      await page.request.post('/api/auth/sign-in/magic-link', {
        data: { callbackURL: '/es/account', email: member.email },
      })
      const mail = await mailSink.waitFor(member.email, { after: marker })
      const link = actionLinkIn(mail.text)
      expect(new URL(link).pathname).toBe('/es/auth/sign-in-link')

      await page.goto(link)
      await expect(
        page.getByText(`Pediste iniciar sesión con ${member.email}.`),
      ).toBeVisible()
      await expectSound(page, `${size.width} wide, Spanish`)
      await page
        .getByRole('button', { name: 'Sí, iniciar sesión', exact: true })
        .click()
      await expect(page).toHaveURL(/\/es\/account$/)
    })
  }
})
