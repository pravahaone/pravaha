import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Where the starter's check script (copied into every new site) says an RTL
 * letter chooses left or right per locale, the PDF letter code holds such a
 * choice.
 */

const root = fileURLToPath(new URL('../../../', import.meta.url))
const script = readFileSync(
  `${root}apps/starter/scripts/check-logical-properties.mjs`,
  'utf8',
)

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`
    return statSync(path).isDirectory() ? files(path) : [path]
  })

describe('the RTL letter the check script describes', () => {
  it('the PDF letter chooses left or right by locale, as the comment says', () => {
    // Only while the comment says so.
    if (!/an RTL letter chooses left\/right per locale/.test(script)) return
    const pdf = files(`${root}packages/next/src/donation/pdf`)
      .filter((path) => /\.tsx?$/.test(path))
      .map((path) => readFileSync(path, 'utf8'))
      .join('\n')
    expect(pdf, 'the letter has right-aligned amount columns').toMatch(
      /text-right/,
    )
    expect
      .soft(
        /\brtl\b|direction|getTextInfo|textDirection/i.test(pdf),
        'check-logical-properties.mjs says an RTL letter chooses left/right per locale; packages/next/src/donation/pdf has no rtl, direction or locale choice',
      )
      .toBe(true)
  })
})
