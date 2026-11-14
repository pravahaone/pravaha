import { describe, expect, it } from 'vitest'

import { localeBadges, localeLabels, locales } from '@/i18n/locales'

/**
 * The locale list is per-site config, so these are the invariants a
 * site adding a language has to keep.
 */
describe('locale badges', () => {
  it('covers every locale', () => {
    for (const locale of locales) {
      expect(localeBadges[locale], `no badge for "${locale}"`).toBeTruthy()
    }
  })

  it('⚠️ IS UNIQUE PER LOCALE: the hi/mr collision this exists to prevent', () => {
    // Hindi and Marathi are both Devanagari, so the obvious `अ` for each
    // would give two identical badges, worse than none; a second Devanagari
    // or Latin language meets the same trap.
    const badges = locales.map((locale) => localeBadges[locale])

    expect(
      new Set(badges).size,
      `duplicate badge in ${badges.join(', ')}`,
    ).toBe(badges.length)
  })

  it('stays short enough for the badge box', () => {
    // Two characters is what the 24px box was sized for; three overflow,
    // and nothing else enforces it.
    for (const locale of locales) {
      expect([...localeBadges[locale]].length).toBeLessThanOrEqual(2)
    }
  })

  it('⚠️ USES NO FLAG EMOJI', () => {
    // Flags are regional-indicator pairs (U+1F1E6–U+1F1FF). A flag is a
    // country, not a language, and `sa` has no country at all.
    for (const locale of locales) {
      for (const char of localeBadges[locale]) {
        const code = char.codePointAt(0) ?? 0
        expect(
          code >= 0x1f1e6 && code <= 0x1f1ff,
          `"${locale}" badge contains a regional indicator (flag) character`,
        ).toBe(false)
      }
    }
  })

  it('has an autonym for every locale', () => {
    // The badge is decorative; this is the accessible name, so it is the one
    // that must never be missing.
    for (const locale of locales) {
      expect(localeLabels[locale]).toBeTruthy()
    }
  })
})
