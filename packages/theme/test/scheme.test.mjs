import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'

import { COLOR_SCHEME_STORAGE_KEY } from '../src/scheme.ts'

describe("where the browser keeps a visitor's light or dark choice", () => {
  it("is under the theme's own name, not a plain `theme` a site's own script may keep", () => {
    assert.notEqual(COLOR_SCHEME_STORAGE_KEY, 'theme')
    assert.match(COLOR_SCHEME_STORAGE_KEY, /^theme:/)
  })
})
