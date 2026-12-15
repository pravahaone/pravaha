import { describe, expect, it } from 'vitest'

import { fieldAffectsData } from 'payload/shared'

import {
  declareRoles,
  MEDIA_UPLOAD_CAPABILITY,
  SITE_IDENTITY_CAPABILITY,
} from '../src/access'
import {
  createTestAccessRegistry,
  createTestRequest,
  createTestUser,
} from '../src/access/testing'
import { createMetaGlobal } from '../src/globals/create-meta-global'

describe('the meta global', () => {
  it('keeps each change as a version, the last fifty, with no drafts', () => {
    expect(createMetaGlobal().versions).toEqual({ drafts: false, max: 50 })
  })

  it('lets only whoever keeps the site identity read its versions', async () => {
    const access = createTestAccessRegistry()
    declareRoles(access, 'identitytest', [
      {
        key: 'keeper',
        label: 'Keeper',
        description: 'Keeps the site identity.',
        grants: [SITE_IDENTITY_CAPABILITY],
        requires: { twoFactor: false },
      },
      {
        key: 'uploader',
        label: 'Uploader',
        description: 'Adds files to the media library.',
        grants: [MEDIA_UPLOAD_CAPABILITY],
        requires: { twoFactor: false },
      },
    ])
    const readVersions = createMetaGlobal().access?.readVersions
    expect(readVersions).toBeDefined()
    const asked = (user: unknown) =>
      readVersions!({ req: createTestRequest(access, user) } as never)
    expect(await asked(null)).toBe(false)
    expect(await asked(createTestUser('identitytest:uploader'))).toBe(false)
    expect(await asked(createTestUser('identitytest:keeper'))).toBe(true)
  })

  it('holds no contact address, which the site configuration names', () => {
    const names = createMetaGlobal()
      .fields.filter(fieldAffectsData)
      .map((field) => field.name)
    expect(names).toEqual([
      'siteName',
      'siteNameShort',
      'siteDescription',
      'siteTwitterHandle',
      'defaultOgImage',
    ])
  })
})
