import { describe, expect, it } from 'vitest'

import { formatFileSize } from '../../src/content/blocks/documents'

describe('a file’s size', () => {
  it('reads in KB under a megabyte and MB after', () => {
    expect(formatFileSize(512, 'en')).toBe('1 KB')
    expect(formatFileSize(300 * 1024, 'en')).toBe('300 KB')
    expect(formatFileSize(2.5 * 1024 * 1024, 'en')).toBe('2.5 MB')
  })
})
