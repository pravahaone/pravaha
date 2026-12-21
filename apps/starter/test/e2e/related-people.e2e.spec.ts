import {
  actionLinkIn,
  AuthFixtures,
  freshEmail,
  mailSink,
  tokenIn,
} from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

const INVITATION_LINK = /\/auth\/invitation\?token=/
const CAN_REGISTER = 'People related to you can register you for events.'

/**
 * Related people on the account page, the invitation's page, and the two
 * pages against duplicate accounts. A member invites by a link, which a
 * second account opens, signed out first, and accepts; the relationship
 * then shows on both accounts and either can end it. An account made after
 * the invitation is stopped once. "Which address did I use?" answers the
 * same for an address with an account and one without, and mails each.
 */
test.describe('related people', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    test.skip(
      !mailSink.dir(),
      'EMAIL_SINK_DIR is unset: set it and restart the dev server. A skip is not a pass.',
    )
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a member invites by email, another account accepts from the link, and either ends it', async ({
    browser,
    context,
    page,
  }) => {
    const ana = await auth.createUser({ named: true })
    const ravi = await auth.createUser({ named: true })
    const sentTo = freshEmail()
    await auth.signIn(context, ana)

    await page.goto('/en/account')
    const section = page.locator('#related-people')
    await expect(
      section.getByRole('heading', { name: 'People related to me' }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(section.getByText(CAN_REGISTER)).toBeVisible()
    await section.getByLabel('This person is my').selectOption('sibling')
    await section.getByLabel('Their email address').fill(sentTo)
    await section.getByRole('button', { name: 'Send the invitation' }).click()
    // A live region repeats the notice for screen readers: read the visible one.
    await expect(
      section.locator('[data-slot=alert-description]', {
        hasText: 'The invitation was sent. The link below works too.',
      }),
    ).toBeVisible()
    await expect(section.getByText(sentTo)).toBeVisible()

    // Ravi opens the link mailed to another address, signed out.
    const invitation = await mailSink.waitFor(sentTo)
    expect(invitation.text).toMatch(INVITATION_LINK)
    const token = tokenIn(actionLinkIn(invitation.text))
    const raviContext = await browser.newContext()
    const raviPage = await raviContext.newPage()
    await raviPage.goto(
      `/en/auth/invitation?token=${encodeURIComponent(token)}`,
    )
    await expect(
      raviPage.getByText(/invites you to be recorded as/),
    ).toBeVisible({ timeout: 20_000 })
    await expect(raviPage.getByText(CAN_REGISTER)).toBeVisible()
    // The header has its own sign-in link: match these two by their whole name.
    const signIn = raviPage.getByRole('link', {
      exact: true,
      name: 'Sign in',
    })
    const signUp = raviPage.getByRole('link', {
      exact: true,
      name: 'Create an account',
    })
    await expect(signIn).toBeVisible()
    await expect(signUp).toBeVisible()
    // Sign in comes first.
    expect(
      (await signIn.boundingBox())!.x <= (await signUp.boundingBox())!.x,
    ).toBe(true)

    // Signed in under his own address, he accepts.
    await auth.signIn(raviContext, ravi)
    await raviPage.reload()
    // Taken before the click: the mail to Ana can land before the page answers.
    const beforeAccept = mailSink.latestFor(ana.email)?.file
    await raviPage.getByRole('button', { exact: true, name: 'Accept' }).click()
    await expect(raviPage.getByText(/You are now recorded as/)).toBeVisible()
    await expect(
      raviPage.getByRole('button', { name: 'Add this address' }),
    ).toBeVisible()

    // Ana is told, and sees Ravi; she ends it.
    await mailSink.waitFor(ana.email, { after: beforeAccept })
    await page.reload()
    const row = section.getByRole('listitem').filter({ hasText: 'Sibling' })
    await expect(row).toBeVisible({ timeout: 20_000 })
    await row.getByRole('button', { name: /^Actions for / }).click()
    await page.getByRole('menuitem', { name: 'End this relationship' }).click()
    await expect(
      section.locator('[data-slot=alert-description]', {
        hasText: /has ended\.$/,
      }),
    ).toBeVisible()

    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      id: ravi.id,
      overrideAccess: true,
    })
    expect(stored.relationships ?? []).toEqual([])
    await raviContext.close()
  })

  test('a member declines, and an account made after the invitation is stopped first', async ({
    browser,
    context,
    page,
  }) => {
    const ana = await auth.createUser({ named: true })
    await auth.signIn(context, ana)
    await page.goto('/en/account')
    const section = page.locator('#related-people')
    await section.getByRole('button', { name: 'Get a link' }).click({
      timeout: 20_000,
    })
    const url = await section.getByLabel('Invitation link').inputValue()

    const newcomer = await auth.createUser()
    const newContext = await browser.newContext()
    await auth.signIn(newContext, newcomer)
    const newPage = await newContext.newPage()
    await newPage.goto(new URL(url).pathname + new URL(url).search)
    await expect(
      newPage.getByText(`This is a new account for ${newcomer.email}.`),
    ).toBeVisible({ timeout: 20_000 })
    await newPage
      .getByRole('button', { name: 'Continue with this account' })
      .click()
    await newPage.getByRole('button', { exact: true, name: 'Decline' }).click()
    await expect(
      newPage.getByText('You declined the invitation. Nothing was recorded.'),
    ).toBeVisible()
    await newContext.close()
  })

  test('"Which address did I use?" answers the same for every address', async ({
    page,
  }) => {
    const known = await auth.createUser()
    const unknown = freshEmail()
    await stubTurnstile(page)
    await page.goto('/en/login/sign-in')
    await page.getByRole('link', { name: 'Which address did I use?' }).click()
    await expect(page).toHaveURL(/\/en\/auth\/which-address$/)

    const answerFor = async (email: string) => {
      await page.getByLabel('Email address').fill(email)
      await page.getByRole('button', { name: 'Check this address' }).click()
      const answer = await page
        .getByText(/a message is on its way to that address/)
        .textContent()
      await page.getByRole('button', { name: 'Check another address' }).click()
      return answer?.replace(email, '<address>')
    }
    const before = mailSink.latestFor(known.email)?.file
    expect(await answerFor(known.email)).toBe(await answerFor(unknown))
    const mail = await mailSink.waitFor(known.email, { after: before })
    expect(mail.subject).toBe('You have an account here')

    // Only the inbox learns it: where the site has a bot check, the address
    // with no account is told so, with a way to create one.
    if (process.env.TURNSTILE_SECRET_KEY) {
      const told = await mailSink.waitFor(unknown)
      expect(told.subject).toBe('We did not find an account for this address')
      expect(told.text).toContain('/en/login/sign-up')
    }
  })
})
