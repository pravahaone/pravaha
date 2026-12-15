import { isValidElement, type ReactNode } from 'react'
import { Font } from '@react-pdf/renderer'

import { isSkippedCodePoint } from '@pravahaone/payload-donation/lib'

/** A typeface of the site's, from the donation plugin's `letter.fonts`. */
export type LetterFont = { family: string; src: string }

const registered = new Set<string>()

/**
 * Registers each of the site's fonts once, and gives the families a letter
 * is drawn in: the site's, in order, then the built-in Helvetica, which
 * draws only Latin-1. react-pdf draws each character in the first family
 * that has it.
 */
export const registerLetterFonts = (
  fonts: readonly LetterFont[],
): string | string[] => {
  for (const { family, src } of fonts) {
    const key = `${family}\n${src}`
    if (registered.has(key)) continue
    Font.register({ family, src })
    registered.add(key)
  }
  return fonts.length === 0
    ? 'Helvetica'
    : [...new Set(fonts.map(({ family }) => family)), 'Helvetica']
}

/**
 * Returns every string a react-pdf element tree draws, joined, calling its
 * function components with their props; a document's metadata is not drawn.
 */
export const getDrawnText = (node: ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(getDrawnText).join('')
  if (!isValidElement<{ children?: ReactNode }>(node)) return ''
  if (typeof node.type === 'function')
    return getDrawnText(
      (node.type as (props: unknown) => ReactNode)(node.props),
    )
  return getDrawnText(node.props.children)
}

/**
 * Returns whether one of `family`'s fonts has a glyph for each character of
 * `text`, asking the fonts react-pdf draws with: pdfkit's metrics for the
 * built-in Helvetica, the font file for a site's font. Loads each font that
 * is not loaded yet.
 */
export const hasEveryGlyph = async (
  family: string | readonly string[],
  text: string,
): Promise<boolean> => {
  const fonts = await Promise.all(
    [family].flat().map(async (fontFamily) => {
      const source = Font.getFont({ fontFamily })
      await source.load()
      return source.data
    }),
  )
  for (const character of text) {
    const codePoint = character.codePointAt(0)!
    if (isSkippedCodePoint(codePoint)) continue
    if (!fonts.some((font) => font?.hasGlyphForCodePoint(codePoint)))
      return false
  }
  return true
}
