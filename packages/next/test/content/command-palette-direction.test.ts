import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * The search palette is centred with `inset-s-1/2` and `-translate-x-1/2`;
 * under `dir="rtl"` the inset is from the right, so the translate turns
 * too, as the ui package's dialogs do.
 */
describe('the search palette and the page direction', () => {
  it('is centred in right-to-left too', () => {
    const palette = readFileSync(
      new URL('../../src/content/command-palette.tsx', import.meta.url),
      'utf8',
    )
    expect(
      /inset-s-1\/2[^'"`]*-translate-x-1\/2/.test(palette),
      'the palette is centred with inset-s-1/2 and -translate-x-1/2',
    ).toBe(true)
    expect(
      /rtl:translate-x-1\/2/.test(palette),
      'command-palette.tsx: inset-s-1/2 with -translate-x-1/2 and no rtl:translate-x-1/2 sits off centre once dir="rtl"',
    ).toBe(true)
  })
})
