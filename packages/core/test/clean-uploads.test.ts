import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { stripImageMetadata } from '../src/storage/clean-uploads'

describe('an upload cleaned of what its camera wrote', () => {
  it('writes a GIF again as a GIF', async () => {
    const gif = await sharp({
      create: { background: '#0000ff', channels: 3, height: 4, width: 4 },
    })
      .gif()
      .toBuffer()
    const out = await stripImageMetadata(gif)
    expect(out).toBeDefined()
    expect((await sharp(out!).metadata()).format).toBe('gif')
  })

  it('drops an SVG’s metadata element', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><metadata>Made by Example Organization</metadata><rect width="4" height="4"/></svg>',
    )
    const out = await stripImageMetadata(svg)
    expect(out?.toString()).not.toContain('metadata')
    expect(out?.toString()).toContain('<rect')
  })

  it('gives nothing for bytes that are no image it can write again', async () => {
    expect(
      await stripImageMetadata(Buffer.from('not an image')),
    ).toBeUndefined()
  })
})

describe('a direct upload whose cleaned copy cannot be written over it', () => {
  it('removes the browser’s original from the bucket, and fails the upload', async () => {
    const { vi } = await import('vitest')
    const { withCleanUploads } = await import('../src/storage/clean-uploads')
    const photo = await sharp({
      create: { background: 'red', channels: 3, height: 2, width: 2 },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Make: 'Camera' } } })
      .toBuffer()
    const write = vi.fn().mockRejectedValue(new Error('bucket unreachable'))
    const remove = vi.fn().mockResolvedValue(undefined)
    const collection = withCleanUploads(
      { slug: 'media', fields: [], upload: true },
      write,
      remove,
    )
    const hook = collection.hooks!.beforeOperation!.at(-1)!
    await expect(
      hook({
        operation: 'create',
        req: {
          context: { _payloadVerifiedProviderOriginal: { key: 'photo.jpg' } },
          file: {
            data: photo,
            mimetype: 'image/jpeg',
            name: 'photo.jpg',
            size: photo.length,
          },
          t: () => '',
        },
      } as never),
    ).rejects.toThrow('bucket unreachable')
    expect(remove).toHaveBeenCalledWith('photo.jpg')
  })
})
