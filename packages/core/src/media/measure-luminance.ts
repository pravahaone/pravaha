import sharp from 'sharp'

import type { CollectionBeforeChangeHook, TypeWithID } from 'payload'

import { getRgbRelativeLuminance } from '@pravahaone/theme/color'

import { getUploadedImage } from './uploaded-image'

/**
 * Measures an uploaded image's brightness in a 3×3 grid as `luminance`, so text
 * over it gets a scrim sized to the region it covers, not one that assumes a
 * white sky. Nine cells, not one average, which hides a bright patch where the
 * headline sits: a hero takes the maximum of the cells behind its text. Its
 * crop depends on the viewport, so a cell is an estimate; the scrim's minimum
 * alpha covers the rest. Runs `beforeChange`, one resize per upload, and never
 * blocks one: an SVG or a truncated file leaves the field unset for the
 * fallback scrim.
 */
export const setLuminance: CollectionBeforeChangeHook<
  TypeWithID & { luminance?: unknown }
> = async ({ data, req }) => {
  // An alt-text edit uploads nothing and keeps the old measurement.
  const file = req.file
  const input = getUploadedImage(file)
  if (!input) return data

  try {
    const cells = await gridLuminance(input)
    return {
      ...data,
      luminance: {
        cells,
        average: round(cells.reduce((sum, y) => sum + y, 0) / cells.length),
        measuredAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    req.payload.logger.warn(
      { file: file?.name, err: error },
      'could not measure luminance; text over this image will use the fallback scrim',
    )
    return data
  }
}

/** Returns nine cell luminances, in reading order: top-left to bottom-right. */
const gridLuminance = async (input: Buffer | string): Promise<number[]> => {
  const { data } = await sharp(input)
    // Composite onto white rather than drop the alpha: the RGB under a
    // transparent pixel is arbitrary, and white is the conservative reading.
    .flatten({ background: '#ffffff' })
    // Stretch, do not crop: the edges are where a blown-out sky usually is.
    // Downsampling is averaging, so this one resize is the whole measurement.
    .resize(3, 3, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const cells: number[] = []
  for (let i = 0; i < 9; i += 1) {
    const offset = i * 3
    cells.push(
      round(
        getRgbRelativeLuminance(
          data[offset]!,
          data[offset + 1]!,
          data[offset + 2]!,
        ),
      ),
    )
  }
  return cells
}

// Three places keeps the stored JSON readable and is plenty for a two-decimal
// alpha.
const round = (value: number) => Math.round(value * 1000) / 1000
