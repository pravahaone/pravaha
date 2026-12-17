import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  IDENTITIES,
  getPairingNote,
  getPaletteColors,
  PALETTES,
  resolveTheme,
  type DeclaredIdentity,
  type DeclaredPalette,
} from '@pravahaone/theme'

import { defineConfig } from '../src/config'

const site = {
  locales: [
    { code: 'en', label: 'English', badge: 'EN' },
    { code: 'bn', label: 'বাংলা', badge: 'অ' },
  ],
  defaultLocale: 'en',
  timezone: 'UTC',
} as const

describe('defineConfig', () => {
  it('lets no agent in unless the site lists where, and publishes or deletes only where it writes', () => {
    expect(defineConfig({ site }).access.agents).toEqual({
      delete: [],
      publish: [],
      read: [],
      write: [],
    })
    expect(
      defineConfig({
        site,
        access: { agents: { write: ['posts'], publish: ['posts'] } },
      }).access.agents.publish,
    ).toEqual(['posts'])
    expect(() =>
      defineConfig({
        site,
        access: { agents: { read: ['posts'], delete: ['posts'] } },
      }),
    ).toThrow(/access\.agents\.delete\.0: posts is not in agents\.write/)
  })

  it('applies defaults', () => {
    const config = defineConfig({ site })
    expect(config.theme).toEqual({})
    expect(config.site.locales).toHaveLength(2)
  })

  it('takes one currency, US dollars unless the site names another', () => {
    expect(defineConfig({ site }).currency).toBe('USD')
    expect(defineConfig({ site, currency: 'EUR' }).currency).toBe('EUR')
    expect(() => defineConfig({ site, currency: 'euro' })).toThrow(/currency/)
  })

  it('keeps literal locale codes in the type', () => {
    const config = defineConfig({ site })
    const code: 'en' | 'bn' = config.site.locales[0].code
    expect(code).toBe('en')
  })

  it('restricts the color scheme as Payload’s `admin.theme` does, every one allowed unless the site names one', () => {
    expect(defineConfig({ site }).theme.scheme).toBeUndefined()
    expect(defineConfig({ site, theme: { scheme: 'dark' } }).theme.scheme).toBe(
      'dark',
    )
    expect(() =>
      defineConfig({ site, theme: { scheme: 'system' as never } }),
    ).toThrow(/theme\.scheme/)
  })

  it('rejects a defaultLocale that is not configured', () => {
    expect(() =>
      defineConfig({ site: { ...site, defaultLocale: 'fr' } }),
    ).toThrow(/defaultLocale must be one of the configured locales/)
  })

  it('asks for the site’s own time zone, by its IANA name', () => {
    expect(defineConfig({ site }).site.timezone).toBe('UTC')
    expect(() =>
      defineConfig({ site: { ...site, timezone: 'Mars/Olympus_Mons' } }),
    ).toThrow(/expected an IANA time zone/)
  })

  it('takes the site’s country as a two-letter code, and none unless named', () => {
    expect(defineConfig({ site }).site.country).toBeUndefined()
    expect(
      defineConfig({ site: { ...site, country: 'GB' } }).site.country,
    ).toBe('GB')
    expect(() =>
      defineConfig({ site: { ...site, country: 'UK' as never } }),
    ).toThrow(/expected a two-letter country code/)
  })

  it('takes the site’s contact address as an email address, and none unless named', () => {
    expect(defineConfig({ site }).site.contactEmail).toBeUndefined()
    expect(
      defineConfig({ site: { ...site, contactEmail: 'hello@example.org' } })
        .site.contactEmail,
    ).toBe('hello@example.org')
    for (const bad of ['hello', 'hello@', 'hello example.org', '']) {
      expect(
        () => defineConfig({ site: { ...site, contactEmail: bad } }),
        bad,
      ).toThrow(/site\.contactEmail: expected an email address/)
    }
  })

  it('rejects an unknown key rather than ignoring it', () => {
    expect(() => defineConfig({ site, locale: 'en' } as never)).toThrow(
      /Invalid pravaha.config.ts/,
    )
  })

  it('rejects an unregistered theme preset and a malformed season', () => {
    expect(() =>
      defineConfig({ site, theme: { palette: 'paper-evergreeen' } as never }),
    ).toThrow(/theme.palette/)
    expect(() =>
      defineConfig({
        site,
        theme: {
          seasons: [{ from: '1-1', to: '02-14', palette: 'ivory-crimson' }],
        },
      }),
    ).toThrow(/expected MM-DD/)
  })

  it('takes the site’s own palettes and identities beside the shipped ones', () => {
    const harbor = {
      value: 'brand-harbor',
      label: 'Harbor',
      colors: {
        surface: '#f8fcff',
        'surface-raised': '#ffffff',
        'surface-sunken': '#eef4f9',
        ink: '#181e22',
        'ink-muted': '#555c61',
        brand: '#006289',
        'brand-ink': '#f8fcff',
        rule: '#d9dfe3',
      },
    }
    const ledger = {
      value: 'ledger',
      label: 'Ledger',
      mail: { display: 'serif', radius: 2, ruleWidth: 1 },
    } as const
    const config = defineConfig({
      site,
      theme: {
        identity: 'ledger',
        identities: [ledger],
        palette: 'brand-harbor',
        palettes: [harbor],
        seasons: [{ from: '12-01', to: '01-06', palette: 'ivory-crimson' }],
      },
    })
    const july = new Date(Date.UTC(2026, 6, 1))
    expect(resolveTheme(config.theme, july)).toEqual({
      identity: 'ledger',
      palette: 'brand-harbor',
    })
    expect(getPaletteColors('brand-harbor', config.theme.palettes).brand).toBe(
      '#006289',
    )
    // A season may name a declared palette, and wins while it is open.
    const seasonal = defineConfig({
      site,
      theme: {
        palettes: [harbor],
        seasons: [{ from: '06-01', to: '08-31', palette: 'brand-harbor' }],
      },
    })
    expect(resolveTheme(seasonal.theme, july).palette).toBe('brand-harbor')
  })

  it('refuses a look neither shipped nor declared, and a declared one under a shipped name', () => {
    expect(() =>
      defineConfig({ site, theme: { palette: 'brand-harbor' } }),
    ).toThrow(/theme.palette: brand-harbor is neither shipped nor declared/)
    expect(() =>
      defineConfig({
        site,
        theme: {
          seasons: [{ from: '06-01', to: '08-31', palette: 'brand-harbor' }],
        },
      }),
    ).toThrow(/theme.seasons.0.palette/)
    expect(() =>
      defineConfig({
        site,
        theme: {
          identities: [
            {
              value: 'civic',
              label: 'Ours',
              mail: { display: 'sans', radius: 0, ruleWidth: 1 },
            },
          ],
        },
      }),
    ).toThrow(/theme.identities.0.value: civic is already an identity/)
    expect(() =>
      defineConfig({
        site,
        theme: {
          palettes: [
            {
              value: 'brand-harbor',
              label: 'Harbor',
              colors: { surface: 'blue' } as never,
            },
          ],
        },
      }),
    ).toThrow(/theme.palettes.0.colors/)
  })

  it('takes a gallery look from the registry once declared, and refuses it until then', () => {
    const registry = JSON.parse(
      readFileSync(new URL('../../../registry.json', import.meta.url), 'utf8'),
    ) as {
      items: {
        categories?: string[]
        meta: { declare: DeclaredIdentity | DeclaredPalette }
        name: string
      }[]
    }
    const looks = registry.items.filter((item) => item.categories)
    const identities = looks
      .filter((item) => item.categories?.includes('identity'))
      .map((item) => item.meta.declare as DeclaredIdentity)
    const palettes = looks
      .filter((item) => item.categories?.includes('palette'))
      .map((item) => item.meta.declare as DeclaredPalette)
    expect(identities.map(({ value }) => value)).toEqual([
      'open',
      'quiet',
      'serene',
    ])
    expect(palettes.map(({ value }) => value)).toEqual([
      'cool-teal',
      'paper-evergreen',
      'sand-saffron',
      'veil',
    ])
    for (const identity of identities)
      for (const palette of palettes) {
        const config = defineConfig({
          site,
          theme: {
            identity: identity.value,
            identities,
            palette: palette.value,
            palettes,
          },
        })
        expect(resolveTheme(config.theme)).toEqual({
          identity: identity.value,
          palette: palette.value,
        })
      }
    expect(() =>
      defineConfig({ site, theme: { palette: 'sand-saffron' } }),
    ).toThrow(/theme.palette: sand-saffron is neither shipped nor declared/)
    expect(() => defineConfig({ site, theme: { identity: 'quiet' } })).toThrow(
      /theme.identity: quiet is neither shipped nor declared/,
    )
  })

  it('accepts a wrapping seasonal window', () => {
    const config = defineConfig({
      site,
      theme: {
        identity: 'civic',
        seasons: [{ from: '12-01', to: '02-14', palette: 'ivory-crimson' }],
      },
    })
    expect(config.theme.seasons).toHaveLength(1)
  })
})

describe('the shipped looks', () => {
  it('are the default pair and the alternates built for each other, which the pairing note is about', () => {
    expect(IDENTITIES.map(({ value }) => value)).toEqual(['civic', 'editorial'])
    expect(PALETTES.map(({ value }) => value)).toEqual([
      'graphite-cobalt',
      'ivory-crimson',
    ])
    expect(getPairingNote('civic', 'graphite-cobalt')).toBeNull()
    expect(getPairingNote('editorial', 'ivory-crimson')).toBeNull()
    expect(getPairingNote('editorial', 'graphite-cobalt')).toMatch(/gray bars/)
    expect(getPairingNote('civic', 'ivory-crimson')).toMatch(/hard black line/)
  })
})
