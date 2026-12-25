import { describe, expect, it, vi } from 'vitest'

import type { SanitizedConfig } from 'payload'

import { getSmsConsentWords } from '../../src/views/shared/sms-consent'

const sms = vi.hoisted(() => ({
  consent: undefined as undefined | { words: Record<string, string> },
}))

vi.mock('@pravahaone/payload-profile/options', () => ({
  getProfileOptions: () => ({ sms }),
}))

/** A site whose default language is English, or one with one language. */
const site = (localized = true) =>
  ({
    localization: localized ? { defaultLocale: 'en' } : false,
  }) as unknown as SanitizedConfig

describe("the words of the consent box that go to a member's page", () => {
  it("are those of the page's language", () => {
    sms.consent = { words: { en: 'I agree.', es: 'Acepto.' } }
    expect(getSmsConsentWords(site(), 'es')).toEqual({
      locale: 'es',
      words: 'Acepto.',
    })
  })

  it("are those of the site's default language where the page's has none", () => {
    sms.consent = { words: { en: 'I agree.' } }
    expect(getSmsConsentWords(site(), 'es')).toEqual({
      locale: 'en',
      words: 'I agree.',
    })
  })

  it('are none where neither language has any, or the site asks for no consent', () => {
    sms.consent = { words: { fr: "J'accepte." } }
    expect(getSmsConsentWords(site(), 'es')).toBeUndefined()
    expect(getSmsConsentWords(site(false), 'es')).toBeUndefined()
    sms.consent = undefined
    expect(getSmsConsentWords(site(), 'en')).toBeUndefined()
  })
})
