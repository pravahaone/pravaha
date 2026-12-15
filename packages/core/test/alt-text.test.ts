import { afterEach, describe, expect, it } from 'vitest'

import { getAltTextSettings, describeAltText } from '../src/env/alt-text'
import {
  ALT_TEXT_RULE,
  getAltTextResolver,
  unconfiguredResolver,
  validateAltOnUpload,
} from '../src/media/alt-text'

const VARS = ['ALT_TEXT_PROVIDER', 'ALT_TEXT_API_KEY', 'ALT_TEXT_MODEL']

afterEach(() => {
  for (const name of VARS) delete process.env[name]
})

describe('the alt-text provider setting', () => {
  it('is none when nothing is set, or when a provider is named without its key', () => {
    expect(getAltTextSettings()).toEqual({ provider: 'none' })
    process.env.ALT_TEXT_PROVIDER = 'anthropic'
    expect(getAltTextSettings()).toEqual({ provider: 'none' })
    expect(describeAltText(process.env).warnings[0]?.message).toMatch(
      /ALT_TEXT_API_KEY/,
    )
  })

  it('names a provider, its key and an optional model, whatever the case', () => {
    process.env.ALT_TEXT_PROVIDER = ' Mistral '
    process.env.ALT_TEXT_API_KEY = 'key-for-a-test'
    process.env.ALT_TEXT_MODEL = 'a-model'
    expect(getAltTextSettings()).toEqual({
      apiKey: 'key-for-a-test',
      model: 'a-model',
      provider: 'mistral',
    })
  })

  it('reports an unknown provider as ignored, and never prints the key', () => {
    process.env.ALT_TEXT_PROVIDER = 'gemini'
    process.env.ALT_TEXT_API_KEY = 'key-for-a-test'
    const report = describeAltText(process.env)
    const provider = report.entries.find((entry) => entry.name === 'provider')
    expect(provider?.source).toBe('invalid')
    expect(JSON.stringify(report)).not.toContain('key-for-a-test')
  })
})

describe('the resolver', () => {
  it('reads nothing when no provider is set, so the Generate button stays off', async () => {
    const resolver = getAltTextResolver({ provider: 'none' })
    expect(resolver).toBe(unconfiguredResolver)
    expect(resolver.supportedMimeTypes).toEqual([])
  })

  it('is the named provider’s own', () => {
    for (const provider of ['anthropic', 'mistral', 'openai'] as const) {
      expect(getAltTextResolver({ apiKey: 'k', provider }).key).toMatch(
        new RegExp(provider, 'i'),
      )
    }
  })

  it('asks for what can be seen, never who someone is', () => {
    expect(ALT_TEXT_RULE).toMatch(/Never name a person/)
  })
})

describe('the media library’s alt-text rule', () => {
  /** The arguments Payload validates a field with, as far as the rule reads them. */
  const args = (operation: 'create' | 'update', mimeType: string) =>
    ({
      data: { mimeType },
      operation,
      req: { data: { alt: '' }, t: (key: string) => key },
    }) as never

  it('asks for an image’s alt text when it is added, where nothing can generate it', () => {
    const rule = validateAltOnUpload(unconfiguredResolver)
    expect(rule('', args('create', 'image/jpeg'))).toMatch(/Required/)
    expect(rule('   ', args('create', 'image/png'))).toMatch(/Required/)
    expect(rule('A blue square', args('create', 'image/jpeg'))).toBe(true)
    expect(rule('', args('create', 'application/pdf'))).toBe(true)
  })

  it('lets an image be saved first where a provider can generate it', () => {
    const rule = validateAltOnUpload(
      getAltTextResolver({ apiKey: 'k', provider: 'anthropic' }),
    )
    expect(rule('', args('create', 'image/jpeg'))).toBe(true)
  })

  it('asks for it on a later save that sends it, either way', () => {
    const rule = validateAltOnUpload(unconfiguredResolver)
    expect(rule('', args('update', 'image/jpeg'))).toMatch(/Required/)
  })
})
