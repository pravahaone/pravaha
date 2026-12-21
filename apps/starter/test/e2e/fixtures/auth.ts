import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  test,
  type APIRequestContext,
  type APIResponse,
  type BrowserContext,
} from '@playwright/test'

import type { BasePayload } from 'payload'

import { GRANT_SUPERUSER_CONTEXT } from '@pravahaone/core/plugin'
import {
  getAuth,
  buildBetterAuthSchemaOptions,
} from '@pravahaone/payload-profile/auth'

import { failure, getPayloadClient, isNotFound } from './content'

/**
 * Authenticated sessions for the e2e suite. Payload's local strategy is
 * disabled, so sessions come from Better Auth, and sign-in requires a verified
 * email, reached in the product only by a mailed link: a fixture user signs up
 * through the real flow, has `emailVerified` set through the Local API (the
 * one bypass, so verification is left to the specs that read the mail sink),
 * and signs in over HTTP, keeping Better Auth's own cookies. Addresses are on
 * a reserved domain, which the mail sender never delivers to. A spec about a
 * page signs in here, not through the login form, which has its own spec, so
 * it fails when its page breaks.
 */

/** RFC 2606 reserves `.invalid`, so these addresses can never resolve. */
const EMAIL_DOMAIN = 'e2e.invalid'

// Fixed and not a secret: the accounts live in a test database and
// `cleanup()` deletes them.
const PASSWORD = 'e2e-fixture-password-9f3a2b'

/**
 * The origin every `/api/auth/*` POST from a Playwright request context sends,
 * resolved as the config's `baseURL` is. Better Auth checks the origin of a
 * request carrying a cookie, and Playwright's request clients send none, so
 * once a context holds a session a POST without this is refused (403).
 */
export const AUTH_ORIGIN =
  process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000'

/**
 * A fresh, unique fixture address. Exported for a spec that needs the address
 * before the account exists, to place a suppression on it for instance.
 */
export const freshEmail = (): string =>
  `e2e-${randomUUID().slice(0, 8)}@${EMAIL_DOMAIN}`

export type TestUser = {
  email: string
  id: number | string
  password: string
}

/** The `/sign-in/email` rule, read from the auth config, never copied. */
const SIGN_IN_RATE_LIMIT =
  buildBetterAuthSchemaOptions().rateLimit.customRules['/sign-in/email']

const SIGN_IN_WINDOW_MS = SIGN_IN_RATE_LIMIT.window * 1000
const SIGN_IN_COOLDOWN_MS = (SIGN_IN_RATE_LIMIT.window + 5) * 1000

/**
 * Real sign-ins `throttleSignIn` allows between cooldowns: a margin below
 * `max`, so a 429 retry or a request alongside cannot tip the count over.
 */
const SAFE_SIGN_INS_PER_COOLDOWN = SIGN_IN_RATE_LIMIT.max - 6

/*
  The budget is shared by every worker process of a run, as the server
  counts per address, so it lives in a JSON file in the OS temp directory,
  changed under a lock taken by an atomic `mkdir` (it succeeds or fails with
  `EEXIST`, with no check-then-act gap). It resets as Better Auth's limiter
  does: a full window without a request starts the count again.

  The file and the lock are named for the server the run drives. The limit
  is that server's, and two runs on one machine drive two servers: with one
  name they would count each other's sign-ins and wait out each other's
  pauses.
*/
const SIGN_IN_BUDGET_NAME = `pravaha-e2e-signin-budget-${new URL(
  AUTH_ORIGIN,
).host.replaceAll(/[^\w.-]/g, '-')}`
const SIGN_IN_BUDGET_STATE_FILE = join(tmpdir(), `${SIGN_IN_BUDGET_NAME}.json`)
const SIGN_IN_BUDGET_LOCK_DIR = join(tmpdir(), `${SIGN_IN_BUDGET_NAME}.lock`)

/** How long a worker will queue for the lock before giving up loudly, rather than hanging forever. */
const LOCK_ACQUIRE_TIMEOUT_MS = 3 * SIGN_IN_COOLDOWN_MS
/** A lock directory older than this is assumed to be from a crashed process, not a live holder. */
const LOCK_STALE_MS = 3 * 60 * 1000

type SignInBudgetState = { count: number; lastRequestAt: number }

const readSignInBudgetState = (): SignInBudgetState => {
  try {
    return JSON.parse(
      readFileSync(SIGN_IN_BUDGET_STATE_FILE, 'utf8'),
    ) as SignInBudgetState
  } catch {
    // No file yet, or a corrupt one: an empty budget, not an error.
    return { count: 0, lastRequestAt: 0 }
  }
}

const writeSignInBudgetState = (state: SignInBudgetState): void => {
  writeFileSync(SIGN_IN_BUDGET_STATE_FILE, JSON.stringify(state))
}

/** Extend the running test's or hook's timeout by `ms`; nothing outside one, or with no timeout. */
const giveBackTime = (ms: number) => {
  try {
    const info = test.info()
    if (info.timeout > 0) info.setTimeout(info.timeout + ms)
  } catch {
    // Called outside a test: no timeout to extend.
  }
}

/**
 * Run `fn` holding the cross-process budget lock, polling for it until
 * `LOCK_ACQUIRE_TIMEOUT_MS`. The lock is held across a cooldown: the worker
 * that finds the budget spent sleeps it out and resets it before releasing,
 * so the others queue behind one shared wait, which each is given back.
 */
const withSignInBudgetLock = async <T>(fn: () => Promise<T>): Promise<T> => {
  const started = Date.now()
  const deadline = started + LOCK_ACQUIRE_TIMEOUT_MS

  for (;;) {
    try {
      mkdirSync(SIGN_IN_BUDGET_LOCK_DIR)
      break
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err

      // A crashed process's lock must not wedge every later run.
      try {
        const age = Date.now() - statSync(SIGN_IN_BUDGET_LOCK_DIR).mtimeMs
        if (age > LOCK_STALE_MS) {
          rmdirSync(SIGN_IN_BUDGET_LOCK_DIR)
          continue
        }
      } catch {
        // Removed by another worker between the two calls: try again.
      }

      if (Date.now() > deadline) {
        throw new Error(
          'Timed out waiting for the shared e2e sign-in-budget lock ' +
            `(${SIGN_IN_BUDGET_LOCK_DIR}). If a previous run crashed and ` +
            'left it behind, delete that directory and retry.',
        )
      }

      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  giveBackTime(Date.now() - started)

  try {
    return await fn()
  } finally {
    try {
      rmdirSync(SIGN_IN_BUDGET_LOCK_DIR)
    } catch {
      // Already gone: nothing left to release.
    }
  }
}

/**
 * Pace the suite's real `/sign-in/email` traffic so it never meets the limit,
 * which counts every worker's requests and resets only after a window of
 * silence: past `SAFE_SIGN_INS_PER_COOLDOWN` this holds `(window + 5)`
 * seconds. A spec signing in through a form calls it itself. The cost is
 * wall-clock time, which every test that meets the pause or waits behind it
 * is given back: the pause is the suite's, not that test's.
 */
export const throttleSignIn = async (): Promise<void> => {
  await withSignInBudgetLock(async () => {
    const now = Date.now()
    const { count: storedCount, lastRequestAt } = readSignInBudgetState()
    let count =
      lastRequestAt === 0 || now - lastRequestAt >= SIGN_IN_WINDOW_MS
        ? 0
        : storedCount

    if (count >= SAFE_SIGN_INS_PER_COOLDOWN) {
      // Visible, so a slow run reads as waiting on purpose, not hung.
      console.log(
        `[auth fixture] pausing ${SIGN_IN_COOLDOWN_MS}ms after ${count} real ` +
          'sign-ins across the suite, to force a reset on the ' +
          `/sign-in/email rate limit (${SIGN_IN_RATE_LIMIT.max}/` +
          `${SIGN_IN_RATE_LIMIT.window}s, reset-on-idle) before the suite ` +
          'reaches it.',
      )

      giveBackTime(SIGN_IN_COOLDOWN_MS)
      await new Promise((resolve) => setTimeout(resolve, SIGN_IN_COOLDOWN_MS))
      count = 0
    }

    writeSignInBudgetState({ count: count + 1, lastRequestAt: Date.now() })
  })
}

/**
 * Move the budget's last request to when the server answered one. The
 * limiter's window runs from when it counted the request, which can be
 * seconds after `throttleSignIn` stamped it on a busy server; a quiet
 * window measured from the stamp alone would end too soon and let the
 * suite start a new count while the server still holds the old one.
 */
export const signInAnswered = async (): Promise<void> => {
  await withSignInBudgetLock(async () => {
    const state = readSignInBudgetState()
    writeSignInBudgetState({ ...state, lastRequestAt: Date.now() })
  })
}

/**
 * POST to `/sign-in/email`, retrying a 429 behind `throttleSignIn`. A 429 is
 * inconclusive, never a refusal: read as "not signed in", it would let "a
 * closed account cannot sign in" pass while closure did nothing.
 */
const signInRequest = async (
  request: APIRequestContext,
  user: TestUser,
  attempt = 0,
): Promise<{ ok: boolean; status: number; text: string }> => {
  // The first attempt only: a retry is the same sign-in, already counted.
  if (attempt === 0) await throttleSignIn()

  const response = await request.post('/api/auth/sign-in/email', {
    data: { email: user.email, password: user.password },
    failOnStatusCode: false,
    // Always sent: the context may hold a session already (a member's, then
    // `signInAsAdmin`), and without a cookie the check does not run.
    headers: { origin: AUTH_ORIGIN },
  })

  if (response.status() !== 429) await signInAnswered()

  if (response.status() === 429 && attempt < 2) {
    // A short retry only: recovery can need the whole window from the last
    // allowed request, so being over the limit is solved by reusing sessions
    // (`signInAs`), not by sitting it out.
    await new Promise((resolve) => setTimeout(resolve, 5_000))

    return signInRequest(request, user, attempt + 1)
  }

  return {
    ok: response.ok(),
    status: response.status(),
    text: await response.text(),
  }
}

/**
 * Better Auth's two-factor plugin allows 3 requests per 10 seconds on each
 * `/two-factor/*` path. The calls are few, so a 429 is waited out once rather
 * than paced through a shared budget.
 */
const TWO_FACTOR_RETRY_WAIT_MS = 11_000

/**
 * POST to a `/two-factor/*` route, retrying once on 429. Every such call goes
 * through here, the specs' own included: a direct `request.post` reads the
 * limiter's answer as a wrong code.
 */
export const postTwoFactor = async (
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>,
  attempt = 0,
): Promise<APIResponse> => {
  const response = await request.post(path, {
    data,
    failOnStatusCode: false,
    headers: { origin: AUTH_ORIGIN },
  })

  if (response.status() === 429 && attempt < 1) {
    await new Promise((resolve) =>
      setTimeout(resolve, TWO_FACTOR_RETRY_WAIT_MS),
    )

    return postTwoFactor(request, path, data, attempt + 1)
  }

  return response
}

/**
 * Base32, as `@better-auth/utils` writes it (that package is reachable only
 * from inside `better-auth`): `totpURI`'s `secret=` is the raw ASCII secret
 * the server verifies against, base32-encoded, so it decodes back losslessly.
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

const base32Decode = (encoded: string): Uint8Array => {
  const bytes: number[] = []
  let buffer = 0
  let bitsCollected = 0

  for (const char of encoded.toUpperCase()) {
    if (char === '=') break

    const value = BASE32_ALPHABET.indexOf(char)
    if (value === -1) {
      throw new Error(`Invalid Base32 character in TOTP secret: ${char}`)
    }

    buffer = (buffer << 5) | value
    bitsCollected += 5

    if (bitsCollected >= 8) {
      bitsCollected -= 8
      bytes.push((buffer >> bitsCollected) & 255)
    }
  }

  return Uint8Array.from(bytes)
}

/**
 * The raw secret behind a setup key: the base32 `secret=` a screen shows
 * for manual entry, decoded the way `recoverTotpSecret` decodes the URI's.
 */
export const secretFromSetupKey = (setupKey: string): string =>
  new TextDecoder().decode(base32Decode(setupKey))

const recoverTotpSecret = (totpURI: string): string => {
  const secretParam = new URL(totpURI).searchParams.get('secret')

  if (!secretParam) {
    throw new Error(`totpURI has no secret= parameter: ${totpURI}`)
  }

  return secretFromSetupKey(secretParam)
}

export class AuthFixtures {
  private cached = new Map<
    string,
    { cookies: Awaited<ReturnType<BrowserContext['cookies']>>; user: TestUser }
  >()
  private created: (number | string)[] = []

  /**
   * Sign up a user, verify them, and return the credentials.
   *
   * @param email Only when the spec needs the address in advance, to place a
   *   suppression on it before signup; the default keeps workers apart.
   * @param roles As `<module>:<role>` (`core:superuser`); none is an account
   *   holder. Granted after signup through the Local API with `overrideAccess`,
   *   since `grants` is the superuser's at field level, and with the context a
   *   shell's grant carries, since the superuser's role is granted no other way.
   * @param at The locations a per-location role is granted at.
   * @param named Both names on file, as a member's own stay or registration
   *   needs. Sign-up asks for one name, so a fresh account has neither; the
   *   display name is the same either way.
   */
  async createUser({
    at,
    email = freshEmail(),
    named = false,
    roles = [],
  }: {
    at?: (number | string)[]
    email?: string
    named?: boolean
    roles?: string[]
  } = {}): Promise<TestUser> {
    const payload = await getPayloadClient()
    const auth = getAuth(payload as BasePayload)

    // The real signup flow, hooks included, so a fixture cannot drift from
    // what a real registration produces.
    await auth.api.signUpEmail({
      body: {
        email,
        ...(named ? { familyName: 'user', givenName: 'E2E fixture' } : {}),
        name: 'E2E fixture user',
        password: PASSWORD,
      } as never,
    })

    const found = await payload.find({
      collection: 'users',
      limit: 1,
      overrideAccess: true,
      where: { email: { equals: email } },
    })

    const user = found.docs[0]

    if (!user) {
      throw new Error(
        `Signup did not create ${email}. If this is a fresh database, run \`pnpm starter payload seed\` first.`,
      )
    }

    this.created.push(user.id)

    // The verification bypass, in one place so it is auditable.
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        emailVerified: true,
        ...(roles.length > 0
          ? {
              grants: roles.map((role) => ({
                note: 'e2e fixture',
                role,
                ...(at ? { locations: at } : {}),
              })),
            }
          : {}),
      } as never,
      context: { [GRANT_SUPERUSER_CONTEXT]: true },
      overrideAccess: true,
    })

    return { email, id: user.id, password: PASSWORD }
  }

  /**
   * Close an account: a soft delete, an update setting `deletedAt`, as the
   * admin panel does. `payload.delete` removes the row whatever its `trash`
   * argument, which only filters what it may see, so a "closed account cannot
   * sign in" spec built on it would pass because the user is gone.
   */
  async close(id: number | string): Promise<void> {
    const payload = await getPayloadClient()

    await payload.update({
      collection: 'users',
      id,
      data: { deletedAt: new Date().toISOString() },
      overrideAccess: true,
    })
  }

  /**
   * Attempt a sign-in against the running server and report whether it
   * succeeded, without throwing on a refusal: a refusal must come from the
   * real endpoint, not a library call.
   */
  async attemptSignIn(
    request: APIRequestContext,
    user: TestUser,
  ): Promise<{ ok: boolean; status: number }> {
    const result = await signInRequest(request, user)

    // A 429 throws rather than answering `ok: false`, or a spec asserting
    // that a closed account is refused would pass on a throttle.
    if (result.status === 429) {
      throw new Error(
        `Rate limited (429) after retries, so this spec CANNOT distinguish a refusal ` +
          `from a throttle. Reduce sign-ins (see signInAsAdmin) rather than relaxing ` +
          `the limit in better-auth.config.ts.`,
      )
    }

    return { ok: result.ok, status: result.status }
  }

  /**
   * Sign up without verifying, for specs that exercise verification itself:
   * the account is left as a real registration leaves it.
   */
  async createUnverifiedUser(): Promise<TestUser> {
    const payload = await getPayloadClient()
    const auth = getAuth(payload as BasePayload)
    const email = freshEmail()

    await auth.api.signUpEmail({
      body: { email, name: 'E2E unverified user', password: PASSWORD },
    })

    const found = await payload.find({
      collection: 'users',
      limit: 1,
      overrideAccess: true,
      where: { email: { equals: email } },
    })

    const user = found.docs[0]

    if (!user) throw new Error(`Signup did not create ${email}.`)

    this.created.push(user.id)

    return { email, id: user.id, password: PASSWORD }
  }

  /** A superuser: every capability, the panel included. */
  async createAdmin() {
    return this.createUser({ roles: ['core:superuser'] })
  }

  async cleanup() {
    const payload = await getPayloadClient()
    const left: string[] = []

    for (const id of this.created.reverse()) {
      // An account is not deleted while a stay of its holds a room.
      if (payload.collections['reservations' as never]) {
        await payload.delete({
          collection: 'reservations' as never,
          overrideAccess: true,
          where: { customer: { equals: id } },
        })
      }
      await payload
        .delete({ collection: 'users', id, overrideAccess: true })
        .catch((error: unknown) => {
          // A spec may have erased its own user.
          if (!isNotFound(error)) left.push(`users ${id}: ${failure(error)}`)
        })
    }

    this.created = []
    this.cached.clear()
    if (left.length > 0) {
      throw new Error(`Cleanup left accounts behind:\n${left.join('\n')}`)
    }
  }

  /**
   * A session for `role`, signed in once per fixture instance and its cookies
   * reused: the sign-in limit is a real defense, so the suite signs in less.
   * Not for a spec whose subject is the user (erasing or memorializing the
   * actor), or one spec's change becomes another's precondition.
   */
  async signInAs(
    context: BrowserContext,
    /** `<module>:<role>`, or `null` for an account holder with no role. */
    role: null | string,
  ): Promise<TestUser> {
    const key = role ?? '(no role)'
    const hit = this.cached.get(key)

    if (hit) {
      await context.addCookies(hit.cookies)

      return hit.user
    }

    const user = await this.createUser({ roles: role ? [role] : [] })

    await this.signIn(context, user)
    this.cached.set(key, { cookies: await context.cookies(), user })

    return user
  }

  /** `signInAs('core:superuser')`, kept for readability at the call sites. */
  async signInAsAdmin(context: BrowserContext): Promise<TestUser> {
    return this.signInAs(context, 'core:superuser')
  }

  /**
   * Sign `user` in over HTTP against the running server, which mints the
   * cookie: its name, signing secret and flags need not match this process's
   * config (`BETTER_AUTH_SECRET`, the `__Secure-` prefix, the build mode).
   * `context.request` shares the browser context's cookie jar, so the session
   * lands where pages send it.
   */
  async signIn(context: BrowserContext, user: TestUser): Promise<void> {
    const result = await signInRequest(context.request, user)

    if (!result.ok) {
      throw new Error(
        `Sign-in failed for ${user.email} (${result.status}): ${result.text.slice(0, 300)}\n` +
          'If the status is 403, check emailVerified: requireEmailVerification is true.\n' +
          'If it is 429, the suite is signing in too often: prefer signInAsAdmin().',
      )
    }
  }

  /**
   * Enroll `user` in TOTP and return the raw secret for `totpCode`. `user` is
   * signed in on `context` through `signIn` on a fresh `createUser()`, never a
   * cached `signInAs` session, which a later spec would find with 2FA on. The
   * enable call carries the password Better Auth requires of an account that
   * has one.
   */
  async enableTotp(
    context: BrowserContext,
    user: TestUser,
  ): Promise<{ secret: string }> {
    const enableResponse = await postTwoFactor(
      context.request,
      '/api/auth/two-factor/enable',
      { method: 'totp', password: user.password },
    )

    if (!enableResponse.ok()) {
      throw new Error(
        `Enabling TOTP failed for ${user.email} (${enableResponse.status()}): ` +
          `${(await enableResponse.text()).slice(0, 300)}`,
      )
    }

    const { totpURI } = (await enableResponse.json()) as { totpURI: string }
    const secret = recoverTotpSecret(totpURI)

    // The first verify turns 2FA on and rotates the session; over real HTTP
    // the context's cookie jar takes the new cookie by itself.
    const verifyResponse = await postTwoFactor(
      context.request,
      '/api/auth/two-factor/verify-totp',
      { code: await this.totpCode(secret) },
    )

    if (!verifyResponse.ok()) {
      throw new Error(
        `Completing TOTP enrollment failed for ${user.email} ` +
          `(${verifyResponse.status()}): ` +
          `${(await verifyResponse.text()).slice(0, 300)}`,
      )
    }

    return { secret }
  }

  /**
   * Sign in a user already enrolled in TOTP, completing the sign-in-time
   * challenge. `signIn` alone does not throw on such an account: the password
   * is right, so `/sign-in/email` answers `ok` with `twoFactorRedirect: true`
   * and withholds the session until `/two-factor/verify-totp` succeeds.
   */
  async signInWithTotp(
    context: BrowserContext,
    user: TestUser,
    secret: string,
  ): Promise<void> {
    await this.signIn(context, user)

    const verifyResponse = await postTwoFactor(
      context.request,
      '/api/auth/two-factor/verify-totp',
      { code: await this.totpCode(secret) },
    )

    if (!verifyResponse.ok()) {
      throw new Error(
        `Completing TOTP sign-in failed for ${user.email} ` +
          `(${verifyResponse.status()}): ` +
          `${(await verifyResponse.text()).slice(0, 300)}`,
      )
    }
  }

  /**
   * A fresh TOTP code for `secret` from Better Auth's own `generateTOTP`, the
   * algorithm the server checks against. It is server-only, with no route and
   * no ownership check, so only trusted code like this may call it. Ask again
   * for each step: a code holds for its 30-second window.
   */
  async totpCode(secret: string): Promise<string> {
    const payload = await getPayloadClient()
    const auth = getAuth(payload as BasePayload)
    const { code } = await auth.api.generateTOTP({ body: { secret } })

    return code
  }
}

/**
 * Read auth emails out of the mail sink: with `EMAIL_SINK_DIR` set the app
 * writes every auth email to disk, so a link or code sent by mail is a
 * directory read.
 */
export const mailSink = {
  /** Where the app is writing, or `undefined` when the sink is off. */
  dir(): string | undefined {
    const raw = process.env.EMAIL_SINK_DIR?.trim()
    return raw ? raw : undefined
  },

  /**
   * Wait for an email to `to`. Pass `after`, the `file` of `latestFor(to)`
   * taken before the action, whenever the address has had mail (a
   * `createUser` address has its verification email). It polls, as Better
   * Auth sends in the background, and filters by recipient, as parallel
   * workers share the directory.
   */
  async waitFor(
    to: string,
    { after, timeoutMs = 30_000 }: { after?: string; timeoutMs?: number } = {},
  ): Promise<SunkMail> {
    const dir = this.dir()

    if (!dir) {
      throw new Error(
        'EMAIL_SINK_DIR is not set in this process: the sink reader cannot run.',
      )
    }

    const deadline = Date.now() + timeoutMs

    while (Date.now() < deadline) {
      const match = this.latestFor(to)

      // File names are `${Date.now()}-${uuid}`, so "newer than the marker"
      // is a string comparison.
      if (match && (!after || match.file > after)) return match

      await new Promise((resolve) => setTimeout(resolve, 200))
    }

    throw new Error(
      `No auth email for ${to}${after ? ` newer than ${after}` : ''} appeared in ${dir} within ${timeoutMs}ms.\n` +
        '⚠️ If the dev server was ALREADY RUNNING when the suite started, it was ' +
        'reused (reuseExistingServer) and does not have EMAIL_SINK_DIR set. Restart it ' +
        'with the variable, or let Playwright start it.',
    )
  },

  /**
   * Every mail to `to`, oldest first, written after the file `after` names
   * when it is given: for a spec that asserts how many were sent, not only
   * which came last.
   */
  all(to: string, after?: string): SunkMail[] {
    const dir = this.dir()

    if (!dir || !existsSync(dir)) return []

    const mails: SunkMail[] = []
    for (const name of readdirSync(dir)
      .filter((file) => file.endsWith('.json') && (!after || file > after))
      .sort()) {
      try {
        const record = JSON.parse(
          readFileSync(join(dir, name), 'utf8'),
        ) as Omit<SunkMail, 'file'>

        if (record.to === to) mails.push({ ...record, file: name })
      } catch {
        /* A file caught mid-write. The next poll will see it complete. */
      }
    }

    return mails
  },

  /** The newest sunk message for `to`, or undefined. */
  latestFor(to: string): SunkMail | undefined {
    const dir = this.dir()

    if (!dir || !existsSync(dir)) return undefined

    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort()
      .reverse()

    for (const name of files) {
      try {
        const record = JSON.parse(
          readFileSync(join(dir, name), 'utf8'),
        ) as Omit<SunkMail, 'file'>

        if (record.to === to) return { ...record, file: name }
      } catch {
        /* A file caught mid-write. The next poll will see it complete. */
      }
    }

    return undefined
  },
}

/**
 * The link a message asks the reader to open: the first URL carrying a
 * `token` parameter. A message rendered through the shell also links the
 * site's name in its header, so "the first URL" is not the action. A full
 * stop or comma a sentence sets after the link is trimmed, since a server
 * would reject it inside the token; dots inside the URL stay, as a JWT
 * carries them.
 */
export const actionLinkIn = (text: string): string => {
  const urls = (text.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []).map((url) =>
    url.replace(/[.,]+$/, ''),
  )
  const link = urls.find((url) => url.includes('token='))

  if (!link) throw new Error(`No link with a token in the email body:\n${text}`)

  return link
}

/** The `token` parameter of an action link. */
export const tokenIn = (url: string): string => {
  const token = new URL(url).searchParams.get('token')

  if (!token) throw new Error(`No token= parameter in URL: ${url}`)

  return token
}

export type SunkMail = {
  at: string
  /** The sink filename: `${Date.now()}-${uuid}`, so it sorts chronologically. */
  file: string
  /** The html part, when the message has one. */
  html?: string
  subject: string
  text: string
  to: string
}
