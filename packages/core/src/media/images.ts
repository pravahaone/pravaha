import {
  sharpTransformer,
  type SharpCollectionConfig,
} from '@payloadcms/transformer-sharp'
import type { Config } from 'payload'

import type { UploadRegistrations } from '../plugin/registry'

/**
 * Returns the config with a Payload Sharp transformer, under its own slug, over
 * the collections given, each with its own limits and variants. Payload drives
 * a collection's upload through one Sharp transformer, so a collection is given
 * to one call only.
 */
export const withSharpImages = (
  config: Config,
  collections: Readonly<Record<string, SharpCollectionConfig>>,
  slug: string,
): Config =>
  Object.keys(collections).length === 0
    ? config
    : {
        ...config,
        upload: {
          ...config.upload,
          transformers: [
            ...(config.upload?.transformers ?? []),
            sharpTransformer({ collections: { ...collections }, slug }),
          ],
        },
      }

/**
 * Returns the config with one Sharp transformer over every collection a module
 * registered images for: the modules' settings meet here rather than in
 * a transformer each. Its slug is Pravaha's, so a site's own Sharp
 * transformer, over collections of its own, keeps Payload's default.
 */
export const withPravahaImages = (
  config: Config,
  uploads: UploadRegistrations,
): Config =>
  withSharpImages(config, Object.fromEntries(uploads.images), 'pravaha-images')
