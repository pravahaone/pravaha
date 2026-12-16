import type { ConfigDescriber } from './report'

const REPLY_TO_VAR = 'EMAIL_REPLY_TO'
const WEBHOOK_SECRET_VAR = 'RESEND_WEBHOOK_SECRET'

/**
 * Returns the boot report's domain for the two variables a site passes to the
 * subscription module: where replies to an issue go, and the secret Resend's
 * delivery events are verified against, set or not and never any part of it.
 */
export const describeSubscription: ConfigDescriber = (env) => {
  const replyTo = env[REPLY_TO_VAR]?.trim()
  // Untrimmed, as the subscription module verifies against it.
  const secret = Boolean(env[WEBHOOK_SECRET_VAR])
  return {
    domain: 'newsletter',
    entries: [
      {
        envVar: REPLY_TO_VAR,
        name: 'reply-to',
        source: replyTo ? 'env' : 'default',
        value: replyTo || "(the sender's address)",
      },
      {
        envVar: WEBHOOK_SECRET_VAR,
        name: 'delivery-event secret',
        source: secret ? 'env' : 'default',
        value: secret
          ? 'set'
          : '(unset: the webhook answers 500, and Resend retries)',
      },
    ],
    knownEnvVars: [REPLY_TO_VAR, WEBHOOK_SECRET_VAR],
    warnings: [],
  }
}
