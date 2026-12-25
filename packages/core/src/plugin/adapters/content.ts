import type { Config } from 'payload'

import {
  CONTENT_PATHS,
  getBiographyPath,
  getGlossaryPath,
  getContentOptions,
  getContentSlugMap,
  completeLegalFeatureOptions,
  getFormRetentionDays,
  legalNudges,
  REDIRECTS_SLUG,
} from '@pravahaone/payload-content/registration'
import { CONTENT_PERMISSIONS } from '@pravahaone/payload-content/roles'

import {
  MEDIA_MANAGE_CAPABILITY,
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  SITE_IDENTITY_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import type { AccessDeclaration } from '../../access/declare'
import { describePreview } from '../../env/content'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerAdminNudges } from '../nudges'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry, registerUploads } from '../registry'
import { reservePaths } from '../routes'
import {
  createCapabilityDeclaration,
  declareAccess,
  type AccessDeclarations,
} from './declare-access'

const {
  manageAlbums: MANAGE_ALBUMS,
  manageHeaderAndFooter: MANAGE_HEADER_AND_FOOTER,
  manageForms: MANAGE_FORMS,
  updateLegalDocuments: UPDATE_LEGAL_DOCUMENTS,
  managePages: MANAGE_PAGES,
  managePosts: MANAGE_POSTS,
  manageRedirects: MANAGE_REDIRECTS,
  manageTags: MANAGE_TAGS,
  addPhotos: ADD_PHOTOS,
  publishContent: PUBLISH_CONTENT,
  manageLegalDocuments: MANAGE_LEGAL_DOCUMENTS,
  authorPosts: AUTHOR_POSTS,
  reindexSearch: REINDEX_SEARCH,
} = CONTENT_PERMISSIONS

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

// `content.manageLegalDocuments` and `content.reindexSearch` are declared and
// bundled by no role: like `core.assignRoles`, they are the superuser's alone.
const CAPABILITIES: readonly CapabilityDeclaration[] = (
  [
    [MANAGE_PAGES, 'managePages'],
    [MANAGE_POSTS, 'managePosts'],
    [AUTHOR_POSTS, 'authorPosts'],
    [PUBLISH_CONTENT, 'publishContent'],
    [MANAGE_TAGS, 'manageTags'],
    [MANAGE_ALBUMS, 'manageAlbums'],
    [ADD_PHOTOS, 'addPhotos'],
    [MANAGE_FORMS, 'manageForms'],
    [MANAGE_REDIRECTS, 'manageRedirects'],
    [MANAGE_HEADER_AND_FOOTER, 'manageHeaderAndFooter'],
    [UPDATE_LEGAL_DOCUMENTS, 'updateLegalDocuments'],
    [MANAGE_LEGAL_DOCUMENTS, 'manageLegalDocuments'],
    [REINDEX_SEARCH, 'reindexSearch'],
  ] as const
).map(([key, name]) => ({
  key,
  description: inEveryLanguage(`content.capabilities.${name}`),
}))

/**
 * The content module's preset roles. With the module's own
 * capabilities they carry core's: `core.panel`, the media library and,
 * for the administrator, the site's identity. The author only drafts:
 * publishing a page, a post, an editorial record, an album or a legal
 * document is `content.publishContent`, the administrator's and the editor's.
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: inEveryLanguage('content.roles.administrator.label'),
    description: inEveryLanguage('content.roles.administrator.description'),
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      MEDIA_MANAGE_CAPABILITY,
      SITE_IDENTITY_CAPABILITY,
      MANAGE_PAGES,
      MANAGE_POSTS,
      AUTHOR_POSTS,
      PUBLISH_CONTENT,
      MANAGE_TAGS,
      MANAGE_ALBUMS,
      MANAGE_FORMS,
      MANAGE_REDIRECTS,
      MANAGE_HEADER_AND_FOOTER,
      UPDATE_LEGAL_DOCUMENTS,
    ],
  },
  {
    key: 'editor',
    label: inEveryLanguage('content.roles.editor.label'),
    description: inEveryLanguage('content.roles.editor.description'),
    enabled: false,
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      MEDIA_MANAGE_CAPABILITY,
      MANAGE_PAGES,
      MANAGE_POSTS,
      AUTHOR_POSTS,
      PUBLISH_CONTENT,
      MANAGE_TAGS,
      MANAGE_ALBUMS,
    ],
    // Two-step verification by default: an album's photos show people,
    // and the editor reads them before anyone has cleared them.
  },
  {
    key: 'author',
    label: inEveryLanguage('content.roles.author.label'),
    description: inEveryLanguage('content.roles.author.description'),
    grants: [PANEL_CAPABILITY, MEDIA_UPLOAD_CAPABILITY, AUTHOR_POSTS],
    // Reads no one's data but their own posts'.
    requires: { twoFactor: false },
  },
  {
    key: 'photographer',
    label: inEveryLanguage('content.roles.photographer.label'),
    description: inEveryLanguage('content.roles.photographer.description'),
    grants: [PANEL_CAPABILITY, ADD_PHOTOS],
    // Two-step verification by default: the photos show people.
  },
]

/**
 * Registers what the platform knows of the content module that no slug decides;
 * `pravaha()` calls it where the plugin is installed. The policy reads the
 * forms when it is read. A disabled plugin nudges nobody; its task still
 * deletes the submissions their forms keep no longer.
 */
export const registerContent = (config: Config, disabled: boolean): void => {
  registerCapabilities(config, 'content', CAPABILITIES)
  registerRoles(config, 'content', ROLES)
  reservePaths(config, 'content', CONTENT_PATHS)
  registerPolicy(config, {
    features: {
      formsKeptForever: {
        label: createTranslatedLabel('core:policy.formsKeptForever'),
        on: async (payload) =>
          (await getFormRetentionDays(payload)).includes('forever'),
      },
    },
    values: {
      // The longest a form that deletes its submissions keeps them; none
      // where every form keeps them for ever, a feature a policy covers.
      formSubmissionsKeptDays: {
        label: createTranslatedLabel('core:policy.formSubmissionsKeptDays'),
        read: async (payload) => {
          const days = (await getFormRetentionDays(payload)).filter(
            (kept) => kept !== 'forever',
          )
          return days.length > 0 ? String(Math.max(...days.map(Number))) : null
        },
      },
    },
  })
  if (!disabled) registerAdminNudges(config, 'legal', legalNudges)
}

const READS_DRAFTS = [MANAGE_PAGES, MANAGE_POSTS, AUTHOR_POSTS]
const WORKS_ON_ALBUMS = [MANAGE_ALBUMS, ADD_PHOTOS]
const PUBLIC = { kind: 'public' } as const
const published = (capabilities: string[]): AccessDeclaration => ({
  capabilities,
  kind: 'published',
})
const narrowed = (capabilities: string[]): AccessDeclaration => ({
  capabilities,
  kind: 'narrowed',
})
const owner = (capabilities: string[]): AccessDeclaration => ({
  capabilities,
  kind: 'owner',
})
/**
 * Returns the declarations of a collection kept by any of the capabilities,
 * whose read shows anyone what is published.
 */
const keptBy = (...capabilities: string[]) => ({
  create: createCapabilityDeclaration(...capabilities),
  delete: createCapabilityDeclaration(...capabilities),
  read: published(READS_DRAFTS),
  update: createCapabilityDeclaration(...capabilities),
})

/**
 * Registers the content module's part once every plugin has run, by the slugs
 * it resolved: deny-by-default access, the album photos' uploads, the preview
 * secret's line of the boot report, the legal feature tag's options with the
 * features the platform declares at its close, and its collections and globals
 * declared to the access audit. `pravaha()`'s closing plugin calls it before it
 * builds the storage over the uploads.
 */
export const finalizeContent = (config: Config): void => {
  const slugs = getContentSlugMap(config)
  const { preview } = getContentOptions(config)
  // The glossary's page, where the site has one.
  const glossary = getGlossaryPath(config)
  if (glossary) reservePaths(config, 'content', [glossary])
  // A biography's page, once the records' options are read; the path itself
  // stays the editors'.
  const people = getBiographyPath(config)
  if (people) reservePaths(config, 'content', [`${people}/*`])
  // Deny-by-default access only takes away; each collection's own access still
  // decides.
  registerDefaultAccess(config, 'content', {
    collections: {
      [slugs.biographies]: 'public-read',
      [slugs.facilities]: 'public-read',
      ...(glossary && { [slugs.glossary]: 'public-read' }),
      [slugs.places]: 'public-read',
      [slugs.quotes]: 'public-read',
      [slugs.timelineEntries]: 'public-read',
      // Narrowed per album and per photo by their own read rules.
      [slugs.albumPhotos]: 'public-read',
      [slugs.albums]: 'public-read',
      // A visitor submits a form; reading what was submitted needs a
      // capability.
      [slugs.formSubmissions]: { create: 'anyone', kind: 'staff' },
      [slugs.forms]: 'public-read',
      [slugs.legalDocuments]: 'public-read',
      [slugs.pages]: 'public-read',
      [slugs.posts]: 'public-read',
      [REDIRECTS_SLUG]: 'public-read',
      search: 'public-read',
      [slugs.tags]: 'public-read',
    },
    globals: { [slugs.footer]: 'public-read', [slugs.header]: 'public-read' },
  })
  // The album photos are read only through Payload's file route and their
  // read rules, and carry alt text as the media library's images do; whoever
  // adds them may ask for it to be written. The content module re-encodes
  // them itself.
  registerUploads(config, {
    altText: [slugs.albumPhotos],
    altTextBy: WORKS_ON_ALBUMS,
    private: [slugs.albumPhotos],
  })
  requirePravahaRegistry(config).describers.push(
    describePreview(preview.secret),
  )
  completeLegalFeatureOptions(config)
  const records: AccessDeclarations = Object.fromEntries(
    [
      slugs.biographies,
      slugs.places,
      slugs.facilities,
      slugs.timelineEntries,
      slugs.quotes,
      ...(glossary ? [slugs.glossary] : []),
    ].map((slug) => [slug, keptBy(...READS_DRAFTS)]),
  )
  declareAccess(config, {
    collections: {
      [slugs.pages]: keptBy(MANAGE_PAGES),
      [slugs.posts]: {
        create: createCapabilityDeclaration(MANAGE_POSTS, AUTHOR_POSTS),
        delete: owner([MANAGE_POSTS, AUTHOR_POSTS]),
        read: narrowed(READS_DRAFTS),
        update: owner([MANAGE_POSTS, AUTHOR_POSTS]),
      },
      [slugs.tags]: {
        create: createCapabilityDeclaration(MANAGE_TAGS, AUTHOR_POSTS),
        delete: createCapabilityDeclaration(MANAGE_TAGS),
        read: PUBLIC,
        update: createCapabilityDeclaration(MANAGE_TAGS),
      },
      [slugs.legalDocuments]: {
        create: createCapabilityDeclaration(MANAGE_LEGAL_DOCUMENTS),
        delete: createCapabilityDeclaration(MANAGE_LEGAL_DOCUMENTS),
        read: published([UPDATE_LEGAL_DOCUMENTS, MANAGE_LEGAL_DOCUMENTS]),
        update: createCapabilityDeclaration(UPDATE_LEGAL_DOCUMENTS),
      },
      [slugs.albums]: {
        ...keptBy(MANAGE_ALBUMS),
        read: narrowed(WORKS_ON_ALBUMS),
      },
      [slugs.albumPhotos]: {
        create: createCapabilityDeclaration(...WORKS_ON_ALBUMS),
        delete: owner(WORKS_ON_ALBUMS),
        read: narrowed(WORKS_ON_ALBUMS),
        update: owner(WORKS_ON_ALBUMS),
      },
      ...records,
      [REDIRECTS_SLUG]: { ...keptBy(MANAGE_REDIRECTS), read: PUBLIC },
      [slugs.forms]: { ...keptBy(MANAGE_FORMS), read: PUBLIC },
      [slugs.formSubmissions]: {
        create: PUBLIC,
        delete: createCapabilityDeclaration(MANAGE_FORMS),
        read: createCapabilityDeclaration(MANAGE_FORMS),
        update: { kind: 'nobody' },
      },
      search: {
        ...keptBy(REINDEX_SEARCH),
        read: narrowed([]),
      },
    },
    globals: {
      [slugs.footer]: {
        read: PUBLIC,
        update: createCapabilityDeclaration(MANAGE_HEADER_AND_FOOTER),
      },
      [slugs.header]: {
        read: PUBLIC,
        update: createCapabilityDeclaration(MANAGE_HEADER_AND_FOOTER),
      },
    },
  })
}
