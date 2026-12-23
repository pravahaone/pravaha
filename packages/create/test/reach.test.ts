import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import { specifiersOf } from './reach'

const root = mkdtempSync(join(tmpdir(), 'pravaha-reach-'))
afterAll(() => rmSync(root, { force: true, recursive: true }))

const named = (text: string, file = 'case.ts') => {
  writeFileSync(join(root, file), text)
  return specifiersOf(join(root, file))
}

describe('the modules a file names', () => {
  it('finds every form of import and export', () => {
    expect(
      named(
        [
          "import a from 'a'",
          "import type { B } from 'b'",
          "export { c } from 'c'",
          "export * from 'd'",
          "export * as e from 'e'",
          "const f = await import('f')",
          "type G = typeof import('g')",
          "import h = require('h')",
          "declare module 'i' {}",
        ].join('\n'),
      ).sort(),
    ).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'])
  })

  // Each line with what TypeScript 6.0's `preProcessFile` found in it.
  it.each([
    ["require('a')", ['a']],
    ['require(`a`)', ['a']],
    ["require('a', 'b')", ['a']],
    ["new require('a')", ['a']],
    ["module.require('a')", ['a']],
    ["loader.require('a')", ['a']],
    ["loader?.require('a')", ['a']],
    ["define(['a', 'b'], function () {})", ['a', 'b']],
    ["define('name', ['a', 'b'], function () {})", ['a', 'b']],
    ["amd.define(['a'], function () {})", ['a']],
    ["define([dep('a'), 'b'], factory)", ['a', 'b']],
    ['require(name)', []],
    ["require.resolve('a')", []],
    ["loader['require']('a')", []],
    ["loader.import('a')", []],
    ["define('a')", []],
    ['const read = loader.require', []],
  ])('counts a call named require or define as 6.0 did: %s', (text, found) => {
    expect(named(text)).toEqual(found)
  })

  it('finds nothing in a comment, a string or the text between JSX tags', () => {
    expect(
      named(
        [
          "// require('a')",
          'const b = "require(\'b\')"',
          "const c = `import('c')`",
          "export const D = () => <p>require('d')</p>",
        ].join('\n'),
        'case.tsx',
      ),
    ).toEqual([])
  })
})
