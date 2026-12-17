import { describe, expect, it, vi } from 'vitest'

import { withCleanUploads } from '../src/storage/clean-uploads'

/**
 * What Payload hands a hook for a file the browser sent straight to the
 * bucket, when Payload fetches none of its bytes (a video or ISO base media
 * on a collection that lists its types): an empty buffer, the real size and
 * no temporary file.
 */
const directUpload = (mimetype: string, name: string, size: number) => ({
  context: { _payloadVerifiedProviderOriginal: { key: name } },
  file: { data: Buffer.alloc(0), mimetype, name, size },
  t: () => '',
})

describe('a video or M4A sent straight to an S3 bucket', () => {
  it('is saved: the cleaning hook lets a non-image through without its bytes', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    const remove = vi.fn().mockResolvedValue(undefined)
    const collection = withCleanUploads(
      { slug: 'media', fields: [], upload: true },
      write,
      remove,
    )
    const hook = collection.hooks!.beforeOperation!.at(-1)!
    for (const [name, mimetype] of [
      ['clip.mp4', 'video/mp4'],
      ['song.m4a', 'audio/mp4'],
    ] as const) {
      await expect(
        hook({
          operation: 'create',
          req: directUpload(mimetype, name, 5_000_000),
        } as never),
      ).resolves.toBeUndefined()
    }
    expect(write).not.toHaveBeenCalled()
  })
})
