import { describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import { finalizeStore } from '../src/plugin/adapters/store'
import { createRegistry } from '../src/plugin/registry'

const configWith = (...slugs: string[]) =>
  ({
    collections: slugs.map((slug) => ({ fields: [], slug })),
  }) as unknown as Config

describe('the store’s spreadsheets', () => {
  it('keep their files in the private bucket where the site added them', () => {
    const config = configWith('orders', 'exports', 'imports')
    const registry = createRegistry(config, {} as never)
    finalizeStore(config, false)
    expect([...registry.uploads.private]).toEqual(['exports', 'imports'])
  })

  it('register no files where the site has none', () => {
    const config = configWith('orders')
    const registry = createRegistry(config, {} as never)
    finalizeStore(config, false)
    expect([...registry.uploads.private]).toEqual([])
  })
})
