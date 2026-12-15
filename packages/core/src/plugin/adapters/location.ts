import type { Config, Plugin } from 'payload'

import {
  LOCATION_PATHS,
  LOCATION_TREE_PATHS,
} from '@pravahaone/payload-location/lib'
import {
  getLocationOptions,
  type LocationOptions,
} from '@pravahaone/payload-location/options'
import { LOCATION_PERMISSIONS } from '@pravahaone/payload-location/roles'

import {
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import { describeFieldEncryption } from '../../env/profile'
import { stripImageMetadata } from '../../storage/clean-uploads'
import { buildStaticLabel } from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { requirePravahaRegistry } from '../registry'
import { reservePaths } from '../routes'
import { createCapabilityDeclaration, declareAccess } from './declare-access'

// What the platform knows of the location plugin: its
// capabilities and its role, deny-by-default access, its paths by the pages' mode, the
// image cleaner its signatures go through, and its collections' access as
// the audit reads it. Location tells the platform none of it.

const {
  updateTimezones: UPDATE_TIMEZONES,
  manageActivities: MANAGE_ACTIVITIES,
  manageLegalEntities: MANAGE_LEGAL_ENTITIES,
  manageLocations: MANAGE_LOCATIONS,
} = LOCATION_PERMISSIONS

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

// `location.updateTimezones` is declared and bundled by no role: correcting a zone
// is the superuser's alone.
const CAPABILITIES: readonly CapabilityDeclaration[] = (
  [
    [MANAGE_LOCATIONS, 'manageLocations'],
    [MANAGE_LEGAL_ENTITIES, 'manageLegalEntities'],
    [MANAGE_ACTIVITIES, 'manageActivities'],
    [UPDATE_TIMEZONES, 'updateTimezones'],
  ] as const
).map(([key, name]) => ({
  key,
  description: inEveryLanguage(`location.capabilities.${name}`),
}))

/**
 * The module's preset role, with no `supervisor` beside it: "a
 * coordinator's rights at every location" are the reservation module's,
 * so no second role repeats them. A location has a picture, kept in the
 * media library.
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: inEveryLanguage('location.roles.administrator.label'),
    description: inEveryLanguage('location.roles.administrator.description'),
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      MANAGE_LOCATIONS,
      MANAGE_LEGAL_ENTITIES,
      MANAGE_ACTIVITIES,
    ],
  },
]

/** Every operation by the capability, read by anyone. */
const keptBy = (capability: string) => ({
  create: createCapabilityDeclaration(capability),
  delete: createCapabilityDeclaration(capability),
  read: { kind: 'public' } as const,
  update: createCapabilityDeclaration(capability),
})

/**
 * Registers what the platform knows of location that no option decides, and
 * gives a new signature the cleaning every upload has, unless the site
 * passed its own; `pravaha()` calls it where the plugin is installed, before
 * the plugin runs.
 */
export const registerLocation = (config: Config, plugin: Plugin): void => {
  // The keys serve the signatures too; profile's report may already name them.
  const { describers } = requirePravahaRegistry(config)
  if (!describers.includes(describeFieldEncryption)) {
    describers.push(describeFieldEncryption)
  }
  const options = plugin.options as LocationOptions
  plugin.options = {
    ...options,
    signatures: {
      normalize:
        options.signatures?.normalize ??
        (async (bytes, mimeType) => ({
          bytes: (await stripImageMetadata(Buffer.from(bytes))) ?? bytes,
          mimeType,
        })),
    },
  }
  registerCapabilities(config, 'location', CAPABILITIES)
  registerRoles(config, 'location', ROLES)
  registerDefaultAccess(config, 'location', {
    collections: {
      activities: 'public-read',
      'legal-entities': 'public-read',
      locations: 'public-read',
    },
  })
}

/**
 * Location's part once every plugin has run: its paths by the pages' mode
 * it resolved, and its collections declared to the access audit;
 * `pravaha()`'s closing plugin calls it.
 */
export const finalizeLocation = (config: Config): void => {
  reservePaths(
    config,
    'location',
    getLocationOptions(config).pages === 'tree'
      ? LOCATION_TREE_PATHS
      : LOCATION_PATHS,
  )
  declareAccess(config, {
    collections: {
      activities: keptBy(MANAGE_ACTIVITIES),
      'legal-entities': keptBy(MANAGE_LEGAL_ENTITIES),
      // Narrowed to the active locations for anyone; every one for whoever keeps them.
      locations: {
        ...keptBy(MANAGE_LOCATIONS),
        read: { capabilities: [MANAGE_LOCATIONS], kind: 'narrowed' },
      },
    },
  })
}
