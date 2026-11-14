import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SCRIPT = fileURLToPath(
  new URL('../../scripts/generate-apple-client-secret.mjs', import.meta.url),
)

describe('the Sign in with Apple secret script', () => {
  it('signs a secret that verifies, with a throwaway key', () => {
    const out = execFileSync(process.execPath, [SCRIPT, '--self-test'], {
      encoding: 'utf8',
    })
    expect(out).toContain('OK: a secret signed and verified')
  })

  it("refuses a lifetime past Apple's cap", () => {
    expect(() =>
      execFileSync(
        process.execPath,
        [
          SCRIPT,
          '--team-id=T',
          '--client-id=C',
          '--key-id=K',
          '--key-path=missing.p8',
          '--expires-in-days=181',
        ],
        { encoding: 'utf8', stdio: 'pipe' },
      ),
    ).toThrow(/at most|from 1 to 180/)
  })
})
