import { buildStaticLabel } from '../translations/labels'
import {
  ASSIGN_ROLES_CAPABILITY,
  MEDIA_MANAGE_CAPABILITY,
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  REMOVE_ACCOUNTS_CAPABILITY,
  RUN_JOBS_CAPABILITY,
  SITE_IDENTITY_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from './capabilities'

/** The capabilities the platform checks itself, with or without modules. */
export const CORE_CAPABILITIES: readonly CapabilityDeclaration[] = [
  {
    key: PANEL_CAPABILITY,
    description: buildStaticLabel((file) => file.core['capabilities.panel']),
  },
  {
    key: ASSIGN_ROLES_CAPABILITY,
    description: buildStaticLabel(
      (file) => file.core['capabilities.assignRoles'],
    ),
  },
  {
    key: MEDIA_UPLOAD_CAPABILITY,
    description: buildStaticLabel((file) => file.core['capabilities.upload']),
  },
  {
    key: MEDIA_MANAGE_CAPABILITY,
    description: buildStaticLabel((file) => file.core['capabilities.manage']),
  },
  {
    key: SITE_IDENTITY_CAPABILITY,
    description: buildStaticLabel(
      (file) => file.core['capabilities.siteIdentity'],
    ),
  },
  {
    key: RUN_JOBS_CAPABILITY,
    description: buildStaticLabel((file) => file.core['capabilities.runJobs']),
  },
  {
    key: REMOVE_ACCOUNTS_CAPABILITY,
    description: buildStaticLabel(
      (file) => file.core['capabilities.removeAccounts'],
    ),
  },
]

/** The one sitewide role. */
export const CORE_ROLES: readonly RoleInput[] = [
  {
    key: 'superuser',
    label: buildStaticLabel((file) => file.core['roleWords.superuser.label']),
    description: buildStaticLabel(
      (file) => file.core['roleWords.superuser.description'],
    ),
    grants: '*',
  },
]
