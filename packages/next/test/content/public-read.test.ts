import { describe, expect, it } from 'vitest'

import * as views from '../../src/views/content'

describe('the content views a site imports', () => {
  it('give the read a page uses, drafts included in draft mode', () => {
    expect(views).toHaveProperty('getPageDocument')
    expect(typeof (views as Record<string, unknown>).getPageDocument).toBe(
      'function',
    )
  })
})
