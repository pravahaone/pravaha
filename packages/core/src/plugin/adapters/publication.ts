import type { Config } from 'payload'

import { getPublicationOptions } from '@pravahaone/payload-publication/options'
import { PUBLICATION_PERMISSIONS } from '@pravahaone/payload-publication/roles'

import {
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import { buildStaticLabel } from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerUploads } from '../registry'
import { reservePaths } from '../routes'
import { createCapabilityDeclaration, declareAccess } from './declare-access'

// What the platform knows of the publication plugin:
// its capabilities and roles, deny-by-default access, the reader's path, the files among
// the private uploads, and its collections' access as the audit reads it.
// Publication tells the platform none of it.

const {
  managePublicationFiles: MANAGE_PUBLICATION_FILES,
  managePublications: MANAGE_PUBLICATIONS,
  readRestrictedPublications: READ_RESTRICTED_PUBLICATIONS,
  deletePublicationFiles: DELETE_PUBLICATION_FILES,
} = PUBLICATION_PERMISSIONS

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

// `publication.deletePublicationFiles` is declared and bundled by no role: like
// `core.assignRoles`, it is the superuser's alone.
const CAPABILITIES: readonly CapabilityDeclaration[] = (
  [
    [MANAGE_PUBLICATIONS, 'managePublications'],
    [MANAGE_PUBLICATION_FILES, 'managePublicationFiles'],
    [READ_RESTRICTED_PUBLICATIONS, 'readRestrictedPublications'],
    [DELETE_PUBLICATION_FILES, 'deletePublicationFiles'],
  ] as const
).map(([key, name]) => ({
  key,
  description: inEveryLanguage(`publication.capabilities.${name}`),
}))

/**
 * The module's preset roles. Neither reads anyone's data: a
 * publication is a document, and who may read it is its wall.
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: inEveryLanguage('publication.roles.administrator.label'),
    description: inEveryLanguage('publication.roles.administrator.description'),
    // A publication has a cover.
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      MANAGE_PUBLICATIONS,
      MANAGE_PUBLICATION_FILES,
      READ_RESTRICTED_PUBLICATIONS,
    ],
    requires: { twoFactor: false },
  },
  {
    key: 'librarian',
    label: inEveryLanguage('publication.roles.librarian.label'),
    description: inEveryLanguage('publication.roles.librarian.description'),
    enabled: false,
    grants: [PANEL_CAPABILITY, MANAGE_PUBLICATION_FILES],
    requires: { twoFactor: false },
  },
]

const BY_PUBLICATIONS = createCapabilityDeclaration(MANAGE_PUBLICATIONS)

/**
 * Registers what the platform knows of publication that no option decides;
 * `pravaha()` calls it where the plugin is installed.
 */
export const registerPublication = (config: Config): void => {
  registerCapabilities(config, 'publication', CAPABILITIES)
  registerRoles(config, 'publication', ROLES)
  registerDefaultAccess(config, 'publication', {
    collections: {
      'publication-entries': 'public-read',
      'publication-files': 'public-read',
      publications: 'public-read',
      series: 'public-read',
    },
  })
}

/**
 * Publication's part once every plugin has run: the reader's path as the
 * plugin resolved it, the files stored where member documents are, and its
 * collections declared to the access audit, a read behind the wall as
 * narrowed. `pravaha()`'s closing plugin calls it before it builds
 * the storage over the uploads.
 */
export const finalizePublication = (config: Config): void => {
  reservePaths(config, 'publication', [getPublicationOptions(config).basePath])
  registerUploads(config, { private: ['publication-files'] })
  const kept = {
    create: BY_PUBLICATIONS,
    delete: BY_PUBLICATIONS,
    read: { capabilities: [MANAGE_PUBLICATIONS], kind: 'narrowed' } as const,
    update: BY_PUBLICATIONS,
  }
  declareAccess(config, {
    collections: {
      'publication-entries': kept,
      'publication-files': {
        create: createCapabilityDeclaration(
          MANAGE_PUBLICATION_FILES,
          MANAGE_PUBLICATIONS,
        ),
        delete: createCapabilityDeclaration(DELETE_PUBLICATION_FILES),
        read: {
          capabilities: [MANAGE_PUBLICATION_FILES, MANAGE_PUBLICATIONS],
          kind: 'narrowed',
        },
        update: createCapabilityDeclaration(
          MANAGE_PUBLICATION_FILES,
          MANAGE_PUBLICATIONS,
        ),
      },
      publications: kept,
      series: { ...kept, read: { kind: 'public' } },
    },
  })
}
