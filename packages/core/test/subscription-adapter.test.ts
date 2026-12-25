import { describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import { getContentRegistry } from '@pravahaone/payload-content/registries'

import { registerSubscription } from '../src/plugin/adapters/subscription'
import { createRegistry } from '../src/plugin/registry'

const CONTENT = { '@pravahaone/payload-content': {} }

const register = (plugins: Record<string, unknown>, disabled = false) => {
  const config = { collections: [] } as unknown as Config
  createRegistry(config, { access: { roles: {} } } as never)
  registerSubscription(config, plugins, disabled)
  for (const step of getContentRegistry(config).afterPlugins) step(config)
  return config
}

describe('the newsletter’s signup form as a block', () => {
  it('is offered in a page’s layout where the site has pages', () => {
    const { blocks } = getContentRegistry(register(CONTENT))
    expect(blocks.sets.get('page')).toEqual(['newsletterSignup'])
  })

  it('keeps its tables where the module is disabled', () => {
    const { blocks } = register(CONTENT, true)
    expect(blocks?.map(({ slug }) => slug)).toEqual(['newsletterSignup'])
  })

  it('is not there where the site has no pages', () => {
    expect(register({}).blocks).toBeUndefined()
  })
})
