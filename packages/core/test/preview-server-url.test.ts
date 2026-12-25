import { describe, expect, it } from 'vitest'

import { getServerUrlSource } from '../src/env/get-server-url'
import {
  describePlatform,
  getPayloadServerUrl,
  getSiteOrigins,
} from '../src/env/platform'

const preview = {
  PREVIEW_SERVER_URL: 'https://staging.example.org/',
  VERCEL_BRANCH_URL: 'example-git-staging.vercel.app',
  VERCEL_ENV: 'preview',
  VERCEL_PROJECT_PRODUCTION_URL: 'example.org',
  VERCEL_URL: 'example-abc123.vercel.app',
}

describe('a preview that is told its one lasting address', () => {
  it('answers at that address alone, and Payload is given it', () => {
    expect(getServerUrlSource(preview)).toEqual({
      envVar: 'PREVIEW_SERVER_URL',
      url: 'https://staging.example.org',
    })
    expect(getSiteOrigins(preview)).toEqual(['https://staging.example.org'])
    expect(getPayloadServerUrl(preview)).toBe('https://staging.example.org')
  })

  it('is not read outside a preview', () => {
    expect(
      getServerUrlSource({ ...preview, VERCEL_ENV: 'production' }).url,
    ).toBe('https://example.org')
  })

  it('keeps the deployment’s own address where the value is no web address, and says so', () => {
    const refused = { ...preview, PREVIEW_SERVER_URL: 'staging' }
    expect(getServerUrlSource(refused)).toEqual({
      envVar: 'VERCEL_URL',
      refusedPreview: 'staging',
      url: 'https://example-abc123.vercel.app',
    })
    expect(getSiteOrigins(refused)).toEqual([
      'https://example-abc123.vercel.app',
      'https://example-git-staging.vercel.app',
    ])
    const warned = describePlatform(refused).warnings.filter(
      ({ envVar }) => envVar === 'PREVIEW_SERVER_URL',
    )
    expect(warned).toHaveLength(1)
    expect(warned[0]!.message).toContain('"staging"')
    expect(warned[0]!.message).toContain('https://example-abc123.vercel.app')
  })

  it('is a variable the boot report knows, and names as the address’s source', () => {
    const { entries, knownEnvVars, warnings } = describePlatform(preview)
    expect(knownEnvVars).toContain('PREVIEW_SERVER_URL')
    expect(entries.find(({ name }) => name === 'server URL')).toMatchObject({
      envVar: 'PREVIEW_SERVER_URL',
      value: 'https://staging.example.org',
    })
    expect(warnings.map(({ envVar }) => envVar)).not.toContain(
      'PREVIEW_SERVER_URL',
    )
  })
})
