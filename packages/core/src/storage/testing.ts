import { createHash } from 'node:crypto'
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import sharp from 'sharp'

import { createPayloadRequest, type Payload } from 'payload'
import {
  getFileFromUploadInstructions,
  getUploadInstructions,
} from 'payload/internal'

/** An object as the stand-in keeps it. */
export type StoredObject = { body: Buffer; contentType: string }

const xmlError = (code: string, message: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${message}</Message></Error>`

const readRequestBody = async (req: IncomingMessage): Promise<Buffer> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks)
}

/**
 * Returns a body the SDK sent in `aws-chunked` encoding, as it does for a
 * stream, decoded: hexadecimal sizes, each before its chunk, ending at a chunk
 * of none and the trailing checksum.
 */
const unchunked = (raw: Buffer): Buffer => {
  const parts: Buffer[] = []
  let at = 0
  for (;;) {
    const lineEnd = raw.indexOf('\r\n', at)
    const size = Number.parseInt(
      raw.subarray(at, lineEnd).toString().split(';')[0]!,
      16,
    )
    if (!size) return Buffer.concat(parts)
    parts.push(raw.subarray(lineEnd + 2, lineEnd + 2 + size))
    at = lineEnd + 2 + size + 2
  }
}

/**
 * Starts an S3 stand-in for the integration tests, on a local port: path-style
 * PUT (with `If-None-Match: *`), HEAD, GET (with a byte range) and DELETE,
 * which is what Payload's S3 adapter and a browser's direct upload ask of a
 * bucket. Signatures are not checked. `objects` is every bucket's keys as
 * `bucket/key`, for a test to read.
 */
export const startFakeS3 = async () => {
  const objects = new Map<string, StoredObject>()
  const respond = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = decodeURIComponent(url.pathname.slice(1))
    const stored = objects.get(path)
    const raw = await readRequestBody(req)
    if (req.method === 'PUT') {
      if (!path.includes('/')) return res.writeHead(200).end()
      if (req.headers['if-none-match'] === '*' && stored) {
        res.writeHead(412, { 'Content-Type': 'application/xml' })
        return res.end(xmlError('PreconditionFailed', 'The object exists.'))
      }
      const encoding = [
        req.headers['content-encoding'],
        req.headers['x-amz-content-sha256'],
      ]
        .flat()
        .join(' ')
      const body = /aws-chunked|STREAMING-/.test(encoding)
        ? unchunked(raw)
        : raw
      objects.set(path, {
        body,
        contentType: String(
          req.headers['content-type'] ?? 'application/octet-stream',
        ),
      })
      const etag = `"${createHash('md5').update(body).digest('hex')}"`
      return res.writeHead(200, { ETag: etag }).end()
    }
    if (req.method === 'DELETE') {
      objects.delete(path)
      return res.writeHead(204).end()
    }
    if (!stored) {
      res.writeHead(404, { 'Content-Type': 'application/xml' })
      return res.end(
        req.method === 'HEAD'
          ? undefined
          : xmlError('NoSuchKey', 'No such key.'),
      )
    }
    const headers = {
      'Accept-Ranges': 'bytes',
      'Content-Type': stored.contentType,
      ETag: `"${createHash('md5').update(stored.body).digest('hex')}"`,
      'Last-Modified': new Date(0).toUTCString(),
    }
    const range = /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range ?? ''))
    if (range) {
      const start = Number(range[1])
      const end = Math.min(
        range[2] ? Number(range[2]) : stored.body.length - 1,
        stored.body.length - 1,
      )
      const part = stored.body.subarray(start, end + 1)
      res.writeHead(206, {
        ...headers,
        'Content-Length': part.length,
        'Content-Range': `bytes ${start}-${end}/${stored.body.length}`,
      })
      return res.end(req.method === 'HEAD' ? undefined : part)
    }
    res.writeHead(200, { ...headers, 'Content-Length': stored.body.length })
    return res.end(req.method === 'HEAD' ? undefined : stored.body)
  }
  // A throw answers 500, so a test sees it rather than waiting on the socket.
  const server = createServer((req, res) => {
    respond(req, res).catch((error: unknown) => {
      res.writeHead(500).end(String(error))
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
    endpoint: `http://127.0.0.1:${port}`,
    objects,
  }
}

/**
 * Returns the environment that points Pravaha's storage at the stand-in, for a
 * test to stub (`vi.stubEnv`) before it builds its Payload config: an S3
 * provider with a public bucket, a private one where `privateBucket` is given,
 * and no assets hostname. A variable left `undefined` is one the test unsets.
 */
export const buildFakeS3Env = (
  endpoint: string,
  buckets: { privateBucket?: string; publicBucket: string },
): Record<string, string | undefined> => ({
  ASSETS_URL: undefined,
  S3_ACCESS_KEY_ID: 'test',
  S3_ENDPOINT: endpoint,
  S3_FORCE_PATH_STYLE: 'true',
  S3_PRIVATE_BUCKET: buckets.privateBucket,
  S3_PUBLIC_BUCKET: buckets.publicBucket,
  S3_REGION: 'us-east-1',
  S3_SECRET_ACCESS_KEY: 'test-secret-access-key',
  STORAGE_PROVIDER: 's3',
})

/**
 * Sends a file as the admin's upload handler sends one the browser picked:
 * asks for upload instructions, puts the bytes where they say, and creates
 * the document with the upload's reference, as `user`. Returns the
 * document, its file's folder, and every key it keeps in the bucket.
 */
export const sendFromBrowser = async ({
  bytes,
  collection,
  data,
  mimeType,
  name,
  payload,
  user,
}: {
  bytes: Buffer
  collection: string
  data: Record<string, unknown>
  mimeType: string
  name: string
  payload: Payload
  user: unknown
}) => {
  const instructions = (await getUploadInstructions({
    collectionSlug: collection,
    filename: name,
    filesize: bytes.length,
    mimeType,
    req: await createPayloadRequest({ payload, user: user as never }),
  } as never)) as {
    file: Record<string, unknown>
    request: { headers: Record<string, string>; method: string; url: string }
  }
  // The browser sets the length itself.
  const { 'Content-Length': _length, ...headers } = instructions.request.headers
  const put = await fetch(instructions.request.url, {
    body: new Uint8Array(bytes),
    headers,
    method: instructions.request.method,
  })
  if (!put.ok) throw new Error(`the bucket refused the upload: ${put.status}`)
  const req = await createPayloadRequest({ payload, user: user as never })
  const file = await getFileFromUploadInstructions({
    collectionSlug: collection,
    file: instructions.file,
    req,
  } as never)
  const doc = (await payload.create({
    collection: collection as never,
    data: data as never,
    file: file as never,
    overrideAccess: false,
    req,
  })) as { filename: string; id: number | string } & Record<string, unknown>
  const stored = (await payload.findByID({
    collection: collection as never,
    id: doc.id,
    overrideAccess: true,
    showHiddenFields: true,
  })) as StoredFile
  const folder = [stored.prefix, stored._objectKey].filter(Boolean).join('/')
  return { doc, folder: `${folder}/`, keys: getStoredKeys(stored) }
}

/** Where one stored file is: its folder's prefix and key, and its name. */
type StoredFile = {
  _objectKey?: null | string
  filename?: null | string
  prefix?: null | string
}

/**
 * Returns every object a document's upload keeps in its bucket, relative to the
 * bucket: the file, the original Payload keeps of what was sent, and each
 * variant, each in the folder its own `prefix` and `_objectKey` name (a
 * variant without them is in the file's).
 */
const getStoredKeys = (
  stored: StoredFile & {
    original?: null | StoredFile
    variants?: null | Record<string, null | StoredFile>
  },
): string[] => {
  const getStoredFileKey = (file: StoredFile, folder: StoredFile = file) =>
    [
      file.prefix ?? folder.prefix,
      file._objectKey ?? folder._objectKey,
      file.filename,
    ]
      .filter(Boolean)
      .join('/')
  return [
    ...new Set(
      [stored, stored.original, ...Object.values(stored.variants ?? {})]
        .filter((file): file is StoredFile => Boolean(file?.filename))
        .map((file) => getStoredFileKey(file, stored)),
    ),
  ].sort()
}

/** Returns a phone's photo, its GPS in the EXIF. */
export const createGpsPhoto = (): Promise<Buffer> =>
  sharp({
    // color: a test photo's flat fill, never drawn on a page
    create: { background: '#336699', channels: 3, height: 800, width: 1200 },
  })
    .jpeg()
    .withExif({
      IFD3: {
        GPSLatitude: '41/1 52/1 0/1',
        GPSLatitudeRef: 'N',
        GPSLongitude: '87/1 37/1 0/1',
        GPSLongitudeRef: 'W',
      },
    })
    .toBuffer()

/**
 * Returns what an image's bytes say of it: its size, and whether it carries
 * EXIF.
 */
export const readImageFacts = async (bytes: Buffer) => {
  const { exif, height, width } = await sharp(bytes).metadata()
  return { hasExif: exif !== undefined, height, width }
}
