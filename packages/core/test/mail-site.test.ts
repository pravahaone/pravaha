import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import type { BasePayload } from 'payload'

import {
  resolveMailTheme,
  type DeclaredIdentity,
  type DeclaredPalette,
} from '@pravahaone/theme'

import { defineConfig } from '../src/config'
import { mailSite } from '../src/plugin'

const site = {
  defaultLocale: 'en',
  locales: [{ code: 'en', label: 'English' }],
  timezone: 'UTC',
}

describe('the site mail is sent as', () => {
  it("takes the name from the site-identity global and the address from the site's configuration", async () => {
    const config = defineConfig({ site })
    const configured = {
      ...config,
      site: { ...config.site, contactEmail: 'hello@example.org' },
    }
    // A database that still holds the global's old address column.
    const payload = {
      findGlobal: async () => ({
        contactEmail: 'old@example.org',
        siteName: 'Example Organization',
      }),
    } as unknown as BasePayload
    expect(await mailSite(configured).identity(payload, 'en')).toEqual({
      address: 'hello@example.org',
      name: 'Example Organization',
    })
    expect(await mailSite(config).identity(payload, 'en')).toEqual({
      address: undefined,
      name: 'Example Organization',
    })
  })
})

describe('the look mail wears', () => {
  it("is the site's theme, what mail keeps of the identity over the palette's colors", () => {
    const look = mailSite(
      defineConfig({
        site,
        theme: { identity: 'editorial', palette: 'ivory-crimson' },
      }),
    ).theme(new Date())
    expect(look.display).toBe('serif')
    expect(look.radius).toBe(0)
    expect(look.ruleWidth).toBe(2)
    expect(look.colors.brand).toBe('#821829')
    for (const value of Object.values(look.colors)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it("wears the site's own identity and palette", () => {
    const look = resolveMailTheme({
      identities: [
        {
          value: 'ledger',
          label: 'Ledger',
          mail: { display: 'serif', radius: 2, ruleWidth: 1 },
        },
      ],
      identity: 'ledger',
      palette: 'brand-harbor',
      palettes: [
        {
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
        },
      ],
    })
    expect(look.colors.brand).toBe('#006289')
    expect(look.display).toBe('serif')
    expect(look.radius).toBe(2)
    // One the config neither ships nor declares is the default's.
    expect(resolveMailTheme({ palette: 'brand-harbor' }).colors).toEqual(
      resolveMailTheme().colors,
    )
  })

  it('wears a gallery look from the registry as it wore the look when Pravaha shipped it', () => {
    const { items } = JSON.parse(
      readFileSync(new URL('../../../registry.json', import.meta.url), 'utf8'),
    ) as { items: { meta: { declare: unknown }; name: string }[] }
    const declared = (name: string) =>
      items.find((item) => item.name === name)?.meta.declare
    const look = resolveMailTheme({
      identities: [declared('identity-quiet') as DeclaredIdentity],
      identity: 'quiet',
      palette: 'cool-teal',
      palettes: [declared('palette-cool-teal') as DeclaredPalette],
    })
    expect(look.display).toBe('serif')
    expect(look.radius).toBe(6)
    expect(look.ruleWidth).toBe(1)
    expect(look.colors.brand).toBe('#005957')
  })
})
