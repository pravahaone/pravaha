import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import * as coreLib from '../src/lib'

/**
 * Two docs pages name functions, and each exists: the formatters in
 * `@pravahaone/core/lib` (tickets page), and the function that reads the
 * request's user for the reader's pages (publication page).
 */

const root = fileURLToPath(new URL('../../../', import.meta.url))
const read = (path: string) => readFileSync(`${root}${path}`, 'utf8')

/** Every .ts and .tsx file under a folder, skipping node_modules and tests. */
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules' || name === 'test' || name.startsWith('.'))
      return []
    const path = `${dir}/${name}`
    if (statSync(path).isDirectory()) return sources(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })

/**
 * Every built file of the installed modules: npm ships each as `dist`, whose
 * `.js` and `.d.ts` files keep the names its source gives.
 */
const built = (): string[] => {
  const installed = `${root}packages/core/node_modules/@pravahaone`
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = `${dir}/${name}`
      if (statSync(path).isDirectory()) return files(path)
      return /\.(js|d\.ts)$/.test(name) ? [path] : []
    })
  return readdirSync(installed)
    .filter((name) => name === 'shared' || name.startsWith('payload-'))
    .flatMap((name) => files(`${installed}/${name}/dist`))
}

describe('functions the docs name', () => {
  it('tickets.mdx: the names it gives in @pravahaone/core/lib are exported there', () => {
    const page = read('apps/docs/content/docs/modules/reservation/tickets.mdx')
    const line = page
      .split('\n')
      .find((text) => text.includes('in `@pravahaone/core/lib`'))
    expect(
      line,
      'the page names functions in @pravahaone/core/lib',
    ).toBeDefined()
    const named = [...line!.matchAll(/`([a-zA-Z]+)`/g)].map(([, name]) => name!)
    expect(named.length).toBeGreaterThan(0)
    for (const name of named) {
      expect
        .soft(
          name in coreLib,
          `tickets.mdx names \`${name}\` in @pravahaone/core/lib; core/lib exports no such name`,
        )
        .toBe(true)
    }
  })

  it('publication.mdx: the function that reads the user is in the code', () => {
    const page = read('apps/docs/content/docs/modules/publication.mdx')
    const name =
      /`([a-zA-Z]+)` in [^\n]*\n?[^\n]*gets the user from the request/.exec(
        page,
      )?.[1]
    expect(name, 'the page names the function').toBeDefined()
    const modules = built()
    expect(
      modules.length,
      'the installed modules ship built files',
    ).toBeGreaterThan(0)
    const files = [
      ...sources(`${root}packages`),
      ...modules,
      ...sources(`${root}apps/starter/src`),
    ]
    const found = files.filter((file) =>
      new RegExp(`\\b${name}\\b`).test(readFileSync(file, 'utf8')),
    )
    expect
      .soft(found, `publication.mdx names \`${name}\`; no code file has it`)
      .not.toEqual([])
  })
})
