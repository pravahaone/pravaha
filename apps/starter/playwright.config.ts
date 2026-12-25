import { randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

// Payload's loader reads the `.env` files Next would, in its order. A
// variable already set wins, as CI needs for the `DATABASE_URL` and
// `PAYLOAD_SECRET` it exports; the fixtures read them in this process too.
import { loadEnv } from 'payload/node'

import { createTestWalletOptions } from '@pravahaone/payload-reservation/testing'

loadEnv()

// The app writes every auth email to this directory for the specs to read;
// defaulted so a run needs no setup. A reused server keeps the environment
// it started with, so a spec that finds no sink skips and names the fix.
process.env.EMAIL_SINK_DIR ??= '.email-sink'
// `sink` selects the SMS gateway that writes every text to `SMS_SINK_DIR`; unset, the app has none and the phone specs skip.
process.env.SMS_PROVIDER ??= 'sink'
process.env.SMS_SINK_DIR ??= '.sms-sink'

// A ticket offers a phone wallet only with its settings, so a run without a
// site's own gets throwaway ones no wallet trusts: the suite proves the
// buttons, the download and the redirect; the int tests prove the signature.
if (
  !process.env.APPLE_WALLET_PASS_TYPE_ID &&
  !process.env.GOOGLE_WALLET_ISSUER_ID
) {
  const { apple, google } = createTestWalletOptions()
  process.env.APPLE_WALLET_PASS_TYPE_ID = apple.passTypeIdentifier
  process.env.APPLE_WALLET_TEAM_ID = apple.teamIdentifier
  process.env.APPLE_WALLET_CERTIFICATE = Buffer.from(
    apple.certificate,
  ).toString('base64')
  process.env.APPLE_WALLET_KEY = Buffer.from(apple.key).toString('base64')
  process.env.GOOGLE_WALLET_ISSUER_ID = google.issuerId
  process.env.GOOGLE_WALLET_CREDENTIALS_JSON = JSON.stringify({
    client_email: google.serviceAccount.clientEmail,
    private_key: google.serviceAccount.privateKey,
  })
}

/** Whether the platform's three Stripe keys are present, which decides whether this run proves the payments made through Stripe. */
const provesStripe = Boolean(
  process.env.STRIPE_SECRET_KEY &&
  process.env.STRIPE_PUBLISHABLE_KEY &&
  process.env.STRIPE_WEBHOOK_SECRET,
)

const STRIPE_SPECS = /(store|donation|booking)-checkout\.e2e\.spec\.ts$/

// Left out unless the build has a way in off, so that nothing skips.
const SIGN_IN_WAYS_SPECS = /sign-in-ways\.e2e\.spec\.ts$/
const provesSignInWays = Boolean(process.env.E2E_SIGN_IN_OFF)

// Left out unless the server takes an uploaded picture, for the same reason.
const AVATAR_UPLOAD_SPECS = /avatar-upload\.e2e\.spec\.ts$/
const provesAvatarUpload = process.env.E2E_AVATAR_UPLOAD === 'true'

// Left out unless the server asks for consent to texts, for the same reason.
const PHONE_CONSENT_SPECS = /phone-consent\.e2e\.spec\.ts$/
const provesPhoneConsent = Boolean(process.env.E2E_SMS_CONSENT)

// Left out unless the server offers footnotes, for the same reason.
const FOOTNOTES_SPECS = /footnotes\.e2e\.spec\.ts$/
const provesFootnotes = process.env.E2E_FOOTNOTES === 'true'

// In CI `warm-up` alone, as a shard would run all of `project`; the one
// worker there keeps the order of the projects below.
const after = (project: string) => (process.env.CI ? 'warm-up' : project)

/** See https://playwright.dev/docs/test-configuration. */
export default defineConfig({
  testDir: './test/e2e',
  // tsx compiles the workspace packages (`--import=tsx/esm`): Playwright's
  // transform would turn their JSX into component-testing objects, which
  // break the mail templates a fixture renders in this process.
  build: { external: ['**/packages/**'] },
  forbidOnly: !!process.env.CI,
  // On CI a retry lets the skip guard tell a flake from a failure.
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  // `throttleSignIn()` (`test/e2e/fixtures/auth.ts`) can hold every worker
  // behind one shared cooldown of the sign-in window plus five seconds; this
  // fits one cooldown and a test's own work without hiding a hung test.
  timeout: 120 * 1000,
  // The browser's reads land in the burst after that cooldown lets go.
  expect: { timeout: 30_000 },
  // `scripts/check-e2e-skips.mjs` reads the JSON to fail a run with more
  // skips or flakes than allowed. The HTML is written, never served: a server
  // waiting on a keypress would hold an unattended gate open.
  reporter: [
    ['html', { open: 'never' }],
    ['json', { outputFile: 'playwright-report/results.json' }],
    // What CI merges its shards' reports from (`blob-report/`).
    ...(process.env.CI ? [['blob'] as const] : []),
  ],
  use: {
    // Overridable, as CI and a local server are not always on one port.
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',

    trace: 'on-first-retry',
  },
  // `PLAYWRIGHT_EXECUTABLE_PATH`, or else `PLAYWRIGHT_CHANNEL`, runs a local
  // suite on a browser already installed (Playwright takes one, never both).
  // CI installs the pinned Chromium, so the run that counts is reproducible.
  projects: [
    // Requests the first routes once, in order, so a dev server's cold
    // compile is paid and measured here (`warm-up.setup.ts`), not in a test.
    {
      name: 'warm-up',
      testMatch: /warm-up\.setup\.ts$/,
    },
    {
      name: 'chromium',
      dependencies: ['warm-up'],
      // `rate-limit` and the Stripe specs run in their own projects below.
      testIgnore: [
        /rate-limit\.e2e\.spec\.ts$/,
        STRIPE_SPECS,
        ...(provesSignInWays ? [] : [SIGN_IN_WAYS_SPECS]),
        ...(provesAvatarUpload ? [] : [AVATAR_UPLOAD_SPECS]),
        ...(provesPhoneConsent ? [] : [PHONE_CONSENT_SPECS]),
        ...(provesFootnotes ? [] : [FOOTNOTES_SPECS]),
      ],
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
          ? {
              launchOptions: {
                executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
              },
            }
          : { channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' }),
      },
    },
    // Only where the platform's Stripe keys are set, and then always: the
    // specs pay in test mode (the account needs ACH Direct Debit on) and
    // replay signed webhook events. Without the keys there is no project, so
    // nothing skips; it follows `chromium`, as `rate-limit` follows it.
    ...(provesStripe
      ? [
          // Whether the sandbox offers what the specs pay with.
          {
            name: 'stripe-preflight',
            testMatch: /stripe\.setup\.ts$/,
          },
          {
            name: 'stripe',
            dependencies: [after('chromium'), 'stripe-preflight'],
            testMatch: STRIPE_SPECS,
            use: {
              ...devices['Desktop Chrome'],
              ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
                ? {
                    launchOptions: {
                      executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
                    },
                  }
                : { channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' }),
            },
          },
        ]
      : []),
    // Better Auth's `/sign-in/email` limiter counts in the server's memory,
    // one budget for every spec and worker, and recovers only after an idle
    // window (the profile plugin's `src/auth/better-auth.config.ts`). Proving
    // its 429 spends that budget, so this runs after every other project.
    {
      name: 'rate-limit',
      dependencies: [after(provesStripe ? 'stripe' : 'chromium')],
      testMatch: /rate-limit\.e2e\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
          ? {
              launchOptions: {
                executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
              },
            }
          : { channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' }),
      },
    },
  ],
  // A production build: several specs cover metadata and route handlers
  // that behave differently under `next dev`, which is not what ships, so
  // only `test:e2e:dev` swaps in `pnpm dev`. A server already on the port is
  // reused, so one started with `pnpm dev:logged` keeps its output on disk.
  webServer: {
    command:
      process.env.PLAYWRIGHT_WEB_SERVER_CMD ?? 'pnpm build && pnpm start',
    // The server writes the sink files, so it is given them explicitly.
    env: {
      // A production build makes a role that asks for two-step verification
      // inert until its holder enrolls. The fixtures' superusers
      // never enroll, so it is off here and the boot report says so; the unit
      // tests hold the enforcement (`packages/core/test/capabilities.test.ts`).
      ENFORCE_TWO_FACTOR: process.env.ENFORCE_TWO_FACTOR ?? 'false',
      DATABASE_IDLE_TRANSACTION_TIMEOUT_MS:
        process.env.DATABASE_IDLE_TRANSACTION_TIMEOUT_MS ?? '30000', // a stalled write fails the run
      DATABASE_POOL_TIMEOUT_MS: process.env.DATABASE_POOL_TIMEOUT_MS ?? '5000', // a starved pool names itself
      // A key made for the run where the machine sets none, so a legal
      // entity's signature can be saved; the run's database is made fresh.
      FIELD_ENCRYPTION_KEYS:
        process.env.FIELD_ENCRYPTION_KEYS || randomBytes(32).toString('hex'),
      EMAIL_SINK_DIR: process.env.EMAIL_SINK_DIR ?? '.email-sink',
      SMS_PROVIDER: process.env.SMS_PROVIDER ?? 'sink',
      SMS_SINK_DIR: process.env.SMS_SINK_DIR ?? '.sms-sink',
      // Cloudflare's always-passing test secret, so the endpoints behind the
      // captcha take any token; set only where a real secret is configured.
      // A production build allows it, and no secret, on a localhost address.
      // A reused server keeps its own, and the specs that need it then skip.
      ...(process.env.TURNSTILE_SECRET_KEY
        ? { TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA' }
        : {}),
    },
    reuseExistingServer: true,
    // The server's log in the run's, so a hang leaves its trace.
    stdout: 'pipe',
    timeout: 10 * 60 * 1000,
    url: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
  },
})
