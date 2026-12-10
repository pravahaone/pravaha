import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { localesCheck } from '../src/cli/locales-check'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { force: true, recursive: true })
  process.exitCode = undefined
})

describe('a check command that finds something', () => {
  it('returns its exit code, so --json says it failed', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'locales-'))
    dirs.push(dir)
    writeFileSync(join(dir, 'en.json'), JSON.stringify({ stray: { key: 'x' } }))
    const outcome = (await localesCheck.handler({
      args: { dir },
      getConfig: async () => ({ custom: {} }),
      getPayload: async () => undefined,
      help: () => undefined,
      isJSON: true,
    } as never)) as { exitCode?: number; result: { findings: string[] } }
    expect(outcome.result.findings.length).toBeGreaterThan(0)
    expect(outcome.exitCode).toBe(1)
  })
})
