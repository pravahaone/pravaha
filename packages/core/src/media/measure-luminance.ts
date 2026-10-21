import sharp from 'sharp'

import type { CollectionBeforeChangeHook, TypeWithID } from 'payload'

import { uploadedImageOf } from './uploaded-image'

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
export const measureMediaLuminance: CollectionBeforeChangeHook<
  TypeWithID & { luminance?: unknown }
> = async ({ data, req }) => {
  // An alt-text edit uploads nothing and keeps the old measurement.
  const file = req.file
  const input = uploadedImageOf(file)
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

/** Nine cell luminances, reading order: top-left to bottom-right. */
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
        relativeLuminance(data[offset]!, data[offset + 1]!, data[offset + 2]!),
      ),
    )
  }
  return cells
}

// WCAG 2.x relative luminance from 8-bit sRGB, linearized first: sRGB is
// gamma-encoded, and WCAG contrast is defined on linear luminance.
const relativeLuminance = (r: number, g: number, b: number): number => {
  const linear = (value: number) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }

  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

// Three places keeps the stored JSON readable and is plenty for a two-decimal alpha.
const round = (value: number) => Math.round(value * 1000) / 1000
