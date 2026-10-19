import { describe, expect, it } from 'vitest'

import { describePreview } from '../src/env/content'

describe('the preview secret in the boot report', () => {
  it('says whether the site resolved one, never its value', () => {
    const [entry] = describePreview('f00d')({}).entries
    expect(entry).toMatchObject({ source: 'env', value: 'set' })
    expect(describePreview('')({}).entries[0]?.source).toBe('default')
  })
})
