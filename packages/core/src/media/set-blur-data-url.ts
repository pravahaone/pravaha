import sharp from 'sharp'

import type { CollectionBeforeChangeHook, TypeWithID } from 'payload'

import { getUploadedImage } from './uploaded-image'

/** The long side of the stored preview, in pixels. */
const PREVIEW_SIZE = 16

/**
 * Sets `blurDataURL` to the image shrunk to sixteen pixels on its long side,
 * for `next/image`'s `placeholder="blur"`: each picture loads as a soft version
 * of itself, not one generic placeholder. A WebP data URL of a few hundred
 * bytes that travels with the document, so it costs no request.
 *
 * Runs `beforeChange`, like `setLuminance`, on the bytes or the temporary file
 * Payload holds: one tiny resize per upload. It never blocks an upload: an SVG
 * needs no preview, and a file sharp cannot read leaves the field unset for the
 * generic placeholder. `rotate()` applies the EXIF orientation first.
 */
export const setBlurDataURL: CollectionBeforeChangeHook<
  TypeWithID & { blurDataURL?: null | string }
> = async ({ data, req }) => {
  // A caption edit uploads nothing and keeps the old preview.
  const file = req.file
  const input = getUploadedImage(file)
  if (!input || file?.mimetype === 'image/svg+xml') return data

  try {
    const preview = await sharp(input)
      .rotate()
      .resize(PREVIEW_SIZE, PREVIEW_SIZE, { fit: 'inside' })
      .webp({ quality: 40 })
      .toBuffer()
    return {
      ...data,
      blurDataURL: `data:image/webp;base64,${preview.toString('base64')}`,
    }
  } catch (error) {
    req.payload.logger.warn(
      { err: error, file: file?.name },
      'could not make a blur placeholder; this image will load behind the generic one',
    )
    return data
  }
}
