import { describe, expect, it } from 'vitest'

import { requirePravahaRegistry } from '@pravahaone/core/plugin'

import configPromise from '@/payload.config'

/**
 * Held for this site's whole config: deny-by-default access
 * can only vouch for what a module registered with it, and Payload answers
 * an operation a collection does not name with "any signed-in user": here,
 * every account holder. Both lists must stay empty; a collection a new
 * plugin brings lands in one of them until somebody decides what it is.
 */
describe('deny-by-default access', () => {
  it('knows every collection and global', async () => {
    const config = await configPromise
    const { defaultAccess } = requirePravahaRegistry(config)
    expect(
      config.collections
        .map((collection) => collection.slug)
        .filter((slug) => !defaultAccess.collections.has(slug)),
    ).toEqual([])
    expect(
      config.globals
        .map((global) => global.slug)
        .filter((slug) => !defaultAccess.globals.has(slug)),
    ).toEqual([])
  })

  it('finds no operation left to Payload’s default', async () => {
    const config = await configPromise
    const { defaultAccess } = requirePravahaRegistry(config)
    expect(defaultAccess.unnamed).toEqual([])
  })
})
