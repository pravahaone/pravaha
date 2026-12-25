import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compile } from 'tailwindcss'

/**
 * A heading of running text takes the weight of its own level where the
 * identity sets one, and the one weight of every heading where it sets none.
 */
test('a heading of running text has a weight for its level', async () => {
  const tokens = readFileSync(
    new URL('../src/css/tokens.tailwind.css', import.meta.url),
    'utf8',
  )
  const compiler = await compile(`${tokens}\n@tailwind utilities;`)
  const css = compiler.build(['prose-display'])
  for (const tag of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) {
    assert.match(
      css,
      new RegExp(
        `\\.prose-display ${tag} \\{\\s*font-weight: var\\(--display-weight-${tag}, var\\(--display-weight, 600\\)\\);`,
      ),
    )
  }
})
