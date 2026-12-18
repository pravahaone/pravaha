import { describe, expect, it } from 'vitest'

import { formatFileSize } from '../../src/content/blocks/documents'

const intl = (
  locale: string,
  unit: 'kilobyte' | 'megabyte',
  value: number,
  digits: number,
) =>
  new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
    style: 'unit',
    unit,
  }).format(value)

describe('a file’s size', () => {
  it('reads in kB under a megabyte and MB after, as Intl writes them', () => {
    expect(formatFileSize(512, 'en')).toBe('1 kB')
    expect(formatFileSize(300 * 1024, 'en')).toBe('300 kB')
    expect(formatFileSize(2.5 * 1024 * 1024, 'en')).toBe('2.5 MB')
  })
})

describe('the unit of a file size', () => {
  it.each(['fr', 'ru', 'es'])(
    'writes a %s size with the unit in that language',
    (locale) => {
      const mb = 2.5 * 1024 * 1024
      expect
        .soft(formatFileSize(mb, locale), `megabytes in ${locale}`)
        .toBe(intl(locale, 'megabyte', 2.5, 1))
      expect
        .soft(formatFileSize(300 * 1024, locale), `kilobytes in ${locale}`)
        .toBe(intl(locale, 'kilobyte', 300, 0))
    },
  )
})
