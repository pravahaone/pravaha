import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import {
  LOCATION_PATHS,
  LOCATION_TREE_PATHS,
} from '@pravahaone/payload-location/lib'
import { getLocationOptions } from '@pravahaone/payload-location/options'

import config from '../../dev/location.config'
import { getAccessRegistry, getAccessDeclaration } from '../../src/access'
import {
  requirePravahaRegistry,
  findReservedPathOwner,
  getReservedPaths,
} from '../../src/plugin'

/**
 * The location plugin under `pravaha()`: what the platform registers for
 * it, which the plugin tells it none of.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('locationPlugin() under pravaha()', () => {
  it('declares the capabilities and the one role', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    for (const key of [
      'location.manageActivities',
      'location.manageLocations',
      'location.manageLegalEntities',
      'location.updateTimezones',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('location')
    }
    expect(roles.get('location:administrator')?.grants).toEqual(
      // A location has a picture: the media library's door with it.
      [
        'core.panel',
        'location.manageActivities',
        'location.manageLegalEntities',
        'location.manageLocations',
        'media.upload',
      ].sort(),
    )
  })

  it('in tree mode reserves only the card beneath each page', () => {
    for (const path of LOCATION_TREE_PATHS) {
      expect(getReservedPaths(payload.config)).toContainEqual([
        path,
        'location',
      ])
    }
    for (const path of LOCATION_PATHS) {
      expect(getReservedPaths(payload.config)).not.toContainEqual([
        path,
        'location',
      ])
    }
    expect(
      findReservedPathOwner(payload.config, '/locations/x'),
    ).toBeUndefined()
    expect(findReservedPathOwner(payload.config, '/locations/x/vcard')).toBe(
      'location',
    )
  })

  it('cleans a new signature as an upload is cleaned, keeps no signatures collection, and declares its collections to the audit', async () => {
    const { defaultAccess, uploads } = requirePravahaRegistry(payload.config)
    expect(payload.collections['signatures' as never]).toBeUndefined()
    expect(defaultAccess.collections.get('signatures')).toBeUndefined()
    expect([...uploads.private]).not.toContain('signatures')
    expect(
      getAccessDeclaration(defaultAccess.own.get('collections.locations.read')),
    ).toEqual({
      capabilities: ['location.manageLocations'],
      kind: 'narrowed',
    })
    // A transparent 1×1 PNG, re-encoded as itself.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    )
    const { normalize } = getLocationOptions(payload).signatures
    const cleaned = await normalize?.(png, 'image/png')
    expect(cleaned?.mimeType).toBe('image/png')
    expect(Buffer.from(cleaned!.bytes).subarray(0, 8)).toEqual(
      png.subarray(0, 8),
    )
  })
})
