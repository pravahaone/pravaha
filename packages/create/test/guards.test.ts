import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import { ROOT } from './reach'

type GuardedApps = (root: string, guard: string) => string[]

// The workspace's own reader of the opt-in, which every guard asks.
const GUARDED = join(ROOT, 'tools/scripts/lib/guarded.mjs')
const { guardedApps } = (await import(GUARDED)) as { guardedApps: GuardedApps }

const root = mkdtempSync(join(tmpdir(), 'pravaha-guards-'))
afterAll(() => rmSync(root, { force: true, recursive: true }))

const app = (name: string, pravaha?: unknown) => {
  mkdirSync(join(root, 'apps', name), { recursive: true })
  writeFileSync(
    join(root, 'apps', name, 'package.json'),
    JSON.stringify({ name, ...(pravaha ? { pravaha } : {}) }),
  )
  return join(root, 'apps', name)
}

describe("the guards' reach into a site's app", () => {
  const every = app('every', { guards: 'all' })
  const listed = app('listed', { guards: ['ui-strings'] })
  app('silent')

  it('takes an app that opts in, to all or to the one named, and no other', () => {
    expect(guardedApps(root, 'ui-strings').sort()).toEqual([every, listed])
    expect(guardedApps(root, 'form-state')).toEqual([every])
  })

  it('stops on a guard it does not know', () => {
    app('typo', { guards: ['ui-string'] })
    expect(() => guardedApps(root, 'ui-strings')).toThrow(/ui-string/)
  })
})

describe("the guards' TypeScript adapter", async () => {
  type Parsed = { statements: { getText: () => string }[] }
  const { createSourceFile } = (await import(
    join(ROOT, 'tools/scripts/lib/typescript.mjs')
  )) as { createSourceFile: (fileName: string, text: string) => Parsed }

  it('reads a statement as it is written', () => {
    const [first] = createSourceFile('plain.ts', 'const a = 1\n').statements
    expect(first!.getText()).toBe('const a = 1')
  })

  // With the mark, 7.1 gives every node's text one character late, and a
  // guard that reads it would find nothing and pass.
  it('refuses a file that begins with a byte order mark, by name', () => {
    expect(() =>
      createSourceFile('src/marked.tsx', '\uFEFFconst a = 1\n'),
    ).toThrow('src/marked.tsx begins with a byte order mark')
  })
})
