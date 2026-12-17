import { lexicalEditor } from '@payloadcms/richtext-lexical'
import type { SharpCollectionConfig } from '@payloadcms/transformer-sharp'
import { createFolderField, type CollectionConfig } from 'payload'

import { restrictAuthorshipToStaff } from '@pravahaone/shared/payload'

import {
  anyone,
  can,
  MEDIA_MANAGE_CAPABILITY,
  MEDIA_UPLOAD_CAPABILITY,
} from '../access'
import { MEDIA_FOLDERS_SLUG, MEDIA_SLUG } from '../slugs'
import { createTranslatedLabel } from '../translations/labels'
import { setLuminance } from './measure-luminance'
import {
  assertCanChangeFile,
  canManageMediaField,
  canUpdateMedia,
  managerOnlyUploadFields,
} from './own-uploads'
import { setBlurDataURL } from './set-blur-data-url'

/**
 * What Payload's Sharp transformer makes of every image collection's
 * uploads, so a picture renders the same way wherever it is stored. The
 * original is kept at most 2560 pixels a side; giving a limit makes the
 * transformer re-encode every uploaded image, which applies its rotation
 * and drops its metadata (`withMetadata` stays unset). What Payload keeps
 * of the upload itself, its `original`, is cleaned before it is stored
 * (`withCleanUploads`), so no copy carries the place a photo was taken.
 */
export const IMAGE_SETTINGS = {
  resizeOptions: {
    fit: 'inside',
    height: 2560,
    width: 2560,
    withoutEnlargement: true,
  },
  variants: [
    { name: 'thumbnail', width: 300 },
    { name: 'square', width: 500, height: 500 },
    { name: 'small', width: 600 },
    { name: 'medium', width: 900 },
    { name: 'large', width: 1400 },
    { name: 'xlarge', width: 1920 },
  ],
} satisfies SharpCollectionConfig

/**
 * The media library's image settings: every image's variants, and the one a
 * link preview shows.
 */
export const MEDIA_IMAGE_SETTINGS = {
  ...IMAGE_SETTINGS,
  variants: [
    ...IMAGE_SETTINGS.variants,
    { name: 'og', width: 1200, height: 630 },
  ],
} satisfies SharpCollectionConfig

/**
 * What the media library takes: images Sharp re-encodes, sound and video,
 * and documents a page links to. An image Sharp cannot re-encode (an
 * iPhone's HEIC, a JPEG XL) would be stored as sent, its metadata with it,
 * so it is refused before the browser sends it anywhere, and its sender
 * exports a JPEG. A list, not a wildcard: Payload's own refusal of
 * executables applies only where a collection names no types.
 */
const MEDIA_MIME_TYPES = [
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/svg+xml',
  'image/tiff',
  'image/webp',
  'audio/*',
  'video/*',
  'application/epub+zip',
  'application/pdf',
  'application/vnd.oasis.opendocument.presentation',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
  'text/plain',
]

/**
 * Returns the shared media library. Authors upload so they can illustrate their
 * own posts, and may later fix the alt text and caption of the files they
 * added; replacing, editing or deleting an asset can break pages an author
 * never touched, so that stays with editors. A file the system added (a seed, a
 * migration) carries no `createdBy`, so it is the editors' alone by
 * construction, not by mistake. Reads are public: these are the images the site
 * serves.
 */
export const createMediaCollection = ({
  staticDir,
}: {
  /**
   * Where files are kept when no storage adapter takes the collection, such
   * as a site's `public/media`.
   */
  staticDir: string
}): CollectionConfig =>
  // Who added or last changed a file is staff's to read; the file is
  // everyone's.
  restrictAuthorshipToStaff({
    slug: MEDIA_SLUG,
    access: {
      // Whoever attaches an image adds one (`media.upload`: an author, a
      // merchandiser, whoever keeps locations or events). A file is shared by
      // every page that shows it, so replacing or removing one is
      // `media.manage`'s, whoever added it; whoever added it may describe it
      // better (`canUpdateMedia`, `canManageMediaField`, `assertCanChangeFile`).
      create: can(MEDIA_UPLOAD_CAPABILITY, MEDIA_MANAGE_CAPABILITY),
      delete: can(MEDIA_MANAGE_CAPABILITY),
      read: anyone,
      update: canUpdateMedia,
    },
    hooks: {
      beforeOperation: [assertCanChangeFile],
      beforeChange: [setLuminance, setBlurDataURL],
    },
    fields: [
      {
        // Derived on upload by `setLuminance`; one JSON blob rather than
        // nine columns because it is never queried. Absent for non-images and
        // for images that could not be measured, which the readers treat as the
        // fallback scrim.
        name: 'luminance',
        type: 'json',
        access: { update: canManageMediaField },
        admin: {
          description: createTranslatedLabel('core:media.luminanceDescription'),
          readOnly: true,
        },
      },
      {
        // Made on upload by `setBlurDataURL`: the image at sixteen pixels,
        // drawn blurred while the real one loads. Never edited, so never shown.
        name: 'blurDataURL',
        type: 'text',
        access: { update: canManageMediaField },
        admin: { hidden: true },
      },
      {
        name: 'caption',
        type: 'richText',
        editor: lexicalEditor({
          features: ({ rootFeatures }) => [...rootFeatures],
        }),
        localized: true,
      },
      // Filing: one folder, chosen from the header of the document; moving a
      // file later is the library's.
      {
        ...createFolderField({ relationTo: MEDIA_FOLDERS_SLUG }),
        access: { update: canManageMediaField },
      },
      ...managerOnlyUploadFields(),
    ],
    upload: {
      staticDir,
      adminThumbnail: 'thumbnail',
      focalPoint: true,
      mimeTypes: MEDIA_MIME_TYPES,
    },
    versions: false,
  })
