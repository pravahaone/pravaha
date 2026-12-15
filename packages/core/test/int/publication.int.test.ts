import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { PUBLICATION_PATHS } from '@pravahaone/payload-publication'

import config from '../../dev/publication.config'
import { getAccessRegistry, getAccessDeclaration } from '../../src/access'
import { requirePravahaRegistry, getReservedPaths } from '../../src/plugin'

/**
 * The publication plugin under `pravaha()`: what the platform registers
 * for it, which the plugin tells it none of.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('publicationPlugin() under pravaha()', () => {
  it('declares the capabilities and roles', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    for (const key of [
      'publication.managePublications',
      'publication.managePublicationFiles',
      'publication.readRestrictedPublications',
      'publication.deletePublicationFiles',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('publication')
    }
    const administrator = roles.get('publication:administrator')!
      .grants as string[]
    expect(administrator).toContain('publication.readRestrictedPublications')
    expect(administrator).not.toContain('publication.deletePublicationFiles')
    expect(roles.get('publication:librarian')).toMatchObject({
      enabled: false,
      grants: ['core.panel', 'publication.managePublicationFiles'],
    })
  })

  it('reserves the reader path, keeps the files private, and declares its collections to the audit', () => {
    for (const path of PUBLICATION_PATHS) {
      expect(getReservedPaths(payload.config)).toContainEqual([
        path,
        'publication',
      ])
    }
    const { defaultAccess, uploads } = requirePravahaRegistry(payload.config)
    expect([...uploads.private]).toContain('publication-files')
    expect(
      getAccessDeclaration(
        defaultAccess.own.get('collections.publications.read'),
      ),
    ).toEqual({
      capabilities: ['publication.managePublications'],
      kind: 'narrowed',
    })
    expect(
      getAccessDeclaration(
        defaultAccess.own.get('collections.publication-files.delete'),
      ),
    ).toEqual({
      capabilities: ['publication.deletePublicationFiles'],
      kind: 'capability',
    })
  })
})
