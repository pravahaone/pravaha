import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ROOT } from './reach'

/**
 * The comment on `ADMIN_ROUTE` names every place a site that moves the panel
 * changes, the proxy's matcher included, which spells `admin` too.
 */

describe('moving the admin panel', () => {
  it('the comment names every place that spells the panel’s path', () => {
    const routes = readFileSync(
      join(ROOT, 'apps/starter/src/routes.ts'),
      'utf8',
    )
    const proxy = readFileSync(join(ROOT, 'apps/starter/src/proxy.ts'), 'utf8')
    const comment = routes.slice(0, routes.indexOf('export const ADMIN_ROUTE'))
    const matcher = /matcher:\s*\[[\s\S]*?\]/.exec(proxy)?.[0] ?? ''
    const proxySpellsAdmin = /\badmin\b/.test(matcher)
    expect
      .soft(
        !proxySpellsAdmin || /proxy\.ts|matcher/.test(comment),
        `proxy.ts matcher ${matcher.replace(/\s+/g, ' ')}; routes.ts comment: ${comment.replace(/\s+\*?\s*/g, ' ')}`,
      )
      .toBe(true)
  })
})
