/**
 * Returns the doc comment above each key of `source`, keyed by the key, in
 * source order. A key that appears twice (`palette` on the theme and on a
 * season) is described twice. A comment's prose ends at its first block tag
 * (`@default`, `@example`, `@see`, `@deprecated`), as TypeDoc reads it.
 */
export const readKeyComments = (source) => {
  const found = new Map()
  // A comment directly above a key; one that ends before other code does not count.
  const pattern = /\/\*\*((?:(?!\*\/)[\s\S])*?)\*\/\s*\n\s*(\w+):/g
  for (const [, comment, key] of source.matchAll(pattern)) {
    const lines = comment
      .split('\n')
      .map((line) => line.replace(/^\s*\*\s?/, '').trim())
      .filter(Boolean)
    const tag = lines.findIndex((line) => line.startsWith('@'))
    const prose = (tag === -1 ? lines : lines.slice(0, tag)).join(' ')
    found.set(key, [...(found.get(key) ?? []), prose])
  }
  return found
}

/**
 * Returns `text` safe as MDX prose: braces and angle brackets outside code
 * spans are escaped, since MDX reads `{` as an expression and `<` as a
 * component. A code span is left as written: an escape there would show.
 */
export const escapeMdxText = (text) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, index) =>
      index % 2 === 1 ? part : part.replace(/[{}<>]/g, (char) => `\\${char}`),
    )
    .join('')
