import { describe, expect, it } from 'vitest'

import type { SanitizedConfig } from 'payload'

import { getLocaleDirection } from '../../src/views/site/locale-direction'

const config = {
  localization: {
    defaultLocale: 'en',
    locales: [
      { code: 'en', label: 'English' },
      { code: 'ar', label: 'العربية', rtl: true },
      { code: 'ur', label: 'اردو', rtl: false },
    ],
  },
} as unknown as SanitizedConfig

describe("a page's writing direction", () => {
  it('is right to left for a language Payload marks so', () => {
    expect(getLocaleDirection(config, 'ar')).toBe('rtl')
  })

  it('is left to right for every other language', () => {
    expect(getLocaleDirection(config, 'en')).toBe('ltr')
    expect(getLocaleDirection(config, 'ur')).toBe('ltr')
    expect(getLocaleDirection(config, 'fr')).toBe('ltr')
  })

  it('is left to right on a site with no localization', () => {
    expect(
      getLocaleDirection({ localization: false } as SanitizedConfig, 'en'),
    ).toBe('ltr')
  })
})
