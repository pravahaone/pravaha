import {
  createHeadingAnchors,
  getHeadingText,
} from '@pravahaone/payload-content/lib'

type Fields = Record<string, unknown>

/**
 * Returns a copy of what a page draws with an `anchor` on every heading of
 * its rich text, all from one `createHeadingAnchors`, so that two texts of
 * the page never give the same one. `RichText` does it for its own text; a
 * view that draws several texts calls it once over all of them, in the order
 * of the page. A heading that has an anchor keeps it.
 *
 * Within a text, its own headings come before those in its blocks: a
 * publication's table of contents counts the text's own alone, and its
 * links stay right. A document that is linked to, and so not drawn, is left
 * out; a form block draws its form's texts.
 */
export const addHeadingAnchors = <T>(page: T): T => {
  const copy = structuredClone(page)
  const anchorOf = createHeadingAnchors()

  const visitText = (node: Fields, blocks: unknown[]): void => {
    if (node.type === 'heading') {
      const text = getHeadingText(node)
      if (text) node.anchor ??= anchorOf(text)
    } else if (node.type === 'block') {
      blocks.push(node.fields)
    } else if (Array.isArray(node.children)) {
      for (const child of node.children) visitText(child as Fields, blocks)
    }
  }
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) return value.forEach(visit)
    const fields = value as Fields
    if (fields.root) {
      const blocks: unknown[] = []
      visitText(fields.root as Fields, blocks)
      return blocks.forEach(visit)
    }
    if ('updatedAt' in fields) return
    if (fields.blockType === 'formBlock' && fields.form) {
      Object.values(fields.form).forEach(visit)
    }
    Object.values(fields).forEach(visit)
  }
  visit(copy)
  return copy
}
