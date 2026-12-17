// server-strings: staff — uploads to these collections are made in `/admin`
import { readFile, writeFile } from 'node:fs/promises'
import sharp, { type Sharp } from 'sharp'

import {
  APIError,
  type CollectionBeforeOperationHook,
  type CollectionConfig,
  type PayloadRequest,
} from 'payload'

/**
 * A function that writes bytes over one object in the bucket a collection's
 * direct uploads go to.
 */
export type WriteObject = (
  key: string,
  body: Buffer,
  contentType: string,
) => Promise<unknown>

/** A function that deletes one object from that bucket. */
export type RemoveObject = (key: string) => Promise<unknown>

/**
 * Each format re-encoded in itself, by what the bytes are, not what the
 * sender called them: lossless where the format is, close to the source
 * where it is not.
 */
const ENCODERS: Record<string, (image: Sharp) => Sharp> = {
  gif: (image) => image.gif(),
  heif: (image) => image.avif({ quality: 70 }),
  jpeg: (image) => image.jpeg({ quality: 90 }),
  png: (image) => image.png(),
  tiff: (image) => image.tiff({ compression: 'lzw' }),
  webp: (image) => image.webp({ quality: 90 }),
}

type UploadedFile = NonNullable<PayloadRequest['file']>

const readUploadContents = async (file: UploadedFile): Promise<Buffer> => {
  if (file.tempFilePath) return readFile(file.tempFilePath)
  if (file.data.length !== file.size) {
    throw new Error(
      `storage: only part of ${file.name} reached the server, so what its camera wrote cannot be removed`,
    )
  }
  return file.data
}

/**
 * Returns Sharp's format for the bytes, AVIF told apart from HEIC (both are
 * HEIF).
 */
const getImageFormat = async (input: Buffer): Promise<string | undefined> => {
  try {
    const { compression, format } = await sharp(input).metadata()
    if (format === 'heif') return compression === 'av1' ? 'heif' : undefined
    return format
  } catch {
    return undefined
  }
}

/**
 * Returns the upload, turned upright and stripped of what its camera wrote (the
 * place it was taken, the device, the time), at its own size and with its
 * color profile; a GIF keeps its frames, and an SVG loses its `metadata`
 * elements; undefined where its bytes are not an image Sharp re-encodes.
 */
export const stripImageMetadata = async (
  input: Buffer,
): Promise<Buffer | undefined> => {
  const format = await getImageFormat(input)
  // shortcut: drops `metadata` elements only, not comments or editor attributes; parse the XML if those ever matter.
  if (format === 'svg') {
    return Buffer.from(
      input.toString('utf8').replace(/<metadata[\s\S]*?<\/metadata>/gi, ''),
    )
  }
  const encode = format ? ENCODERS[format] : undefined
  if (!encode) return undefined
  // A GIF has no orientation to read, and rotating would keep one frame.
  const image =
    format === 'gif'
      ? sharp(input, { animated: true })
      : sharp(input).rotate().keepIccProfile()
  return encode(image).toBuffer()
}

/**
 * Returns the hook that puts the cleaned image in place of an upload before
 * Payload keeps any copy of it. Payload stores the source of every upload as
 * its `original`, before any transformer runs, so the request's file is
 * replaced, and a direct upload's object, which Payload keeps as that
 * original, is written over in the bucket (`write`).
 */
const cleanUpload =
  (write?: WriteObject, remove?: RemoveObject): CollectionBeforeOperationHook =>
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- Payload marks the union's 'read' member; this reads 'create' and 'update'
  async ({ operation, req }) => {
    if (operation !== 'create' && operation !== 'update') return
    const file = req.file
    if (!file) return
    // A video or a sound file sent straight to the bucket arrives without
    // its bytes: Payload reads its type from a few byte ranges and nothing
    // else, and what its camera recorded stays, as for any video.
    if (
      /^(?:audio|video)\//.test(file.mimetype) &&
      !file.tempFilePath &&
      file.data.length !== file.size
    ) {
      return
    }
    const contents = await readUploadContents(file)
    // By the bytes, as Payload decides later: a browser may send a photo as
    // `application/octet-stream`, and Payload then keeps it as the image it is.
    if (!file.mimetype.startsWith('image/')) {
      const format = await getImageFormat(contents)
      if (!format || (format !== 'svg' && !(format in ENCODERS))) return
    }
    const bytes = await stripImageMetadata(contents)
    if (!bytes) {
      throw new APIError(
        req.t('core:storage.imageNotCleaned' as never, { name: file.name }),
        400,
      )
    }
    // A temporary file now holds the whole upload, so Payload reads it there.
    if (file.tempFilePath) await writeFile(file.tempFilePath, bytes)
    req.file = {
      ...file,
      data: file.tempFilePath ? Buffer.alloc(0) : bytes,
      size: bytes.length,
    }
    const original = req.context._payloadVerifiedProviderOriginal as
      | undefined
      | { key?: unknown }
    if (typeof original?.key === 'string') {
      if (!write) {
        throw new Error(
          `storage: ${file.name} was sent to a bucket Pravaha cannot write, so what its camera wrote stays there`,
        )
      }
      try {
        await write(original.key, bytes, file.mimetype)
      } catch (error) {
        // No document will point at the browser's object, so neither an
        // erasure nor a delete would find it: it goes, camera data and all.
        await remove?.(original.key).catch(() => undefined)
        throw error
      }
    }
  }

/**
 * Returns an upload collection whose images are cleaned before Payload keeps
 * them: every copy it stores, the original included, carries no
 * EXIF, XMP or IPTC. `write` is how a direct upload's object in the bucket
 * is replaced; without it, the collection takes no direct uploads.
 */
export const withCleanUploads = (
  collection: CollectionConfig,
  write?: WriteObject,
  remove?: RemoveObject,
): CollectionConfig => ({
  ...collection,
  hooks: {
    ...collection.hooks,
    beforeOperation: [
      ...(collection.hooks?.beforeOperation ?? []),
      cleanUpload(write, remove),
    ],
  },
})
