import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Read text messages out of the SMS sink, the phone counterpart of
 * `mailSink` in `./auth.ts`: with `SMS_PROVIDER=sink` the app writes each
 * message to disk (messaging's SMS sink) instead of sending it, so a
 * verification code is a directory read and phone verification is tested
 * end to end with no bypass.
 *
 * The sink is the provider, not a copy: with `SMS_PROVIDER` unset the app
 * sends nothing and the request endpoint answers 503, so a spec skips, with
 * the fix named, when `enabled()` is false. A skip is not a pass.
 */
export type SunkSms = {
  at: string
  body: string
  /** The sink filename - `${Date.now()}-${uuid}`, sorts chronologically. */
  file: string
  to: string
}

export const smsSink = {
  enabled(): boolean {
    return process.env.SMS_PROVIDER?.trim().toLowerCase() === 'sink'
  },

  dir(): string {
    const raw = process.env.SMS_SINK_DIR?.trim()
    return raw ? raw : '.sms-sink'
  },

  latestFor(to: string): SunkSms | undefined {
    const dir = this.dir()

    if (!existsSync(dir)) return undefined

    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort()
      .reverse()

    for (const name of files) {
      try {
        const record = JSON.parse(
          readFileSync(join(dir, name), 'utf8'),
        ) as Omit<SunkSms, 'file'>

        if (record.to === to) return { ...record, file: name }
      } catch {
        // A file mid-write, or not ours. Keep looking.
      }
    }

    return undefined
  },

  async waitFor(
    to: string,
    { after, timeoutMs = 15_000 }: { after?: string; timeoutMs?: number } = {},
  ): Promise<SunkSms> {
    const deadline = Date.now() + timeoutMs

    while (Date.now() < deadline) {
      const match = this.latestFor(to)

      if (match && (!after || match.file > after)) return match

      await new Promise((resolve) => setTimeout(resolve, 200))
    }

    throw new Error(
      `No text message for ${to}${after ? ` newer than ${after}` : ''} appeared in ${this.dir()} within ${timeoutMs}ms.\n` +
        '⚠️ If the dev server was ALREADY RUNNING when the suite started, it was ' +
        'reused (reuseExistingServer) and may not have SMS_PROVIDER=sink set. ' +
        'Restart it with the variable, or let Playwright start it.',
    )
  },

  /** The 6-digit code inside a sunk message. */
  code(message: SunkSms): string {
    const match = message.body.match(/\b(\d{6})\b/)

    if (!match) {
      throw new Error(`No 6-digit code found in sunk SMS: ${message.body}`)
    }

    return match[1]!
  },
}
