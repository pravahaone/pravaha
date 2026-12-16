import type { CollectionConfig } from 'payload'

import {
  can,
  MEDIA_MANAGE_CAPABILITY,
  MEDIA_UPLOAD_CAPABILITY,
} from '../access'
import { MEDIA_FOLDERS_SLUG } from '../slugs'

/**
 * Returns the media library's folders: filing for whoever adds and keeps media,
 * in the admin panel only. Payload's `folders` preset makes this collection the
 * tree and `createFolderField` on `media` files a picture in one folder. The
 * parent field is named `folder`, which Payload also gives the field it finds
 * on `media`, so both read the same way.
 *
 * Whoever adds media may make a folder to put it in; renaming, moving or
 * removing one changes where other people's files are filed, so that is
 * `media.manage`'s.
 */
export const createMediaFoldersCollection = (): CollectionConfig => ({
  slug: MEDIA_FOLDERS_SLUG,
  access: {
    create: can(MEDIA_UPLOAD_CAPABILITY, MEDIA_MANAGE_CAPABILITY),
    delete: can(MEDIA_MANAGE_CAPABILITY),
    read: can(MEDIA_UPLOAD_CAPABILITY, MEDIA_MANAGE_CAPABILITY),
    update: can(MEDIA_MANAGE_CAPABILITY),
  },
  admin: {
    useAsTitle: 'name',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
  ],
  folders: { parentFieldName: 'folder' },
  versions: false,
})
