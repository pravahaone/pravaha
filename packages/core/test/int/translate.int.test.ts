import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '../../dev/translate.config'
import { requirePravahaRegistry } from '../../src/plugin'

/**
 * The translation plugin under `pravaha()`: its report domain and the
 * machine translation a policy may cover, which the platform registers.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('translatePlugin() under pravaha()', () => {
  it('registers its report domain and the machine translation a policy may cover', async () => {
    const registry = requirePravahaRegistry(payload.config)
    const domain = registry.describers
      .map((describe) => describe(process.env))
      .find((each) => each.domain === 'translation')
    expect(
      domain?.entries.find((entry) => entry.name === 'provider')?.value,
    ).toBe('tagging')
    const feature = registry.policy.features.get('machineTranslation')
    expect(await feature?.on(payload)).toBe(true)
  })
})
