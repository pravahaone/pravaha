import { describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import { defineConfig } from '../src/config'
import { pravaha } from '../src/plugin'

/** The config the first of `pravaha()`'s plugins makes from `site`. */
const buildLocalization = async (
  locales: Parameters<typeof defineConfig>[0]['site']['locales'],
) => {
  const [first] = pravaha(
    defineConfig({ site: { defaultLocale: 'en', locales, timezone: 'UTC' } }),
    { media: { staticDir: '/tmp/media' } },
  )
  const built = await first!({} as Config)
  return built.localization
}

describe('the site’s localization', () => {
  it('marks a locale the site reads right to left as Payload’s `rtl`', async () => {
    const localization = await buildLocalization([
      { code: 'en', label: 'English' },
      { code: 'ar', label: 'العربية', rtl: true },
    ])
    expect(localization && localization.locales).toEqual([
      { code: 'en', label: 'English' },
      { code: 'ar', label: 'العربية', rtl: true },
    ])
  })
})
