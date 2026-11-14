import { describe, expect, it } from 'vitest'

import { createClientConfig, getLocalI18n } from 'payload'

import configPromise from '@/payload.config'

/**
 * What the admin panel's server components hand its client components is
 * the client config, and React refuses a function in it. Payload resolves
 * a collection's description function and a field's, and copies a global's
 * `admin.description` through as it is; a plugin that words a global's
 * description as a function passes the type check and breaks every admin
 * page. Held here for the whole site's config, so the mistake is a
 * failing test and not a red panel.
 */
const functionsIn = (value: unknown, path: string, found: string[]): void => {
  if (typeof value === 'function') {
    found.push(path)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      functionsIn(entry, `${path}[${index}]`, found),
    )
    return
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      functionsIn(entry, `${path}.${key}`, found)
    }
  }
}

describe('the client config', () => {
  it('carries no function to the browser', async () => {
    const config = await configPromise
    const i18n = await getLocalI18n({ config, language: 'en' })
    // `user: true` is the complete config, as an authenticated page gets it.
    const client = createClientConfig({
      config,
      i18n: i18n as never,
      importMap: {},
      user: true,
    })
    const found: string[] = []
    functionsIn(client.collections, 'collections', found)
    functionsIn(client.globals, 'globals', found)
    expect(found).toEqual([])
  })
})
