/**
 * A check for directional styling that breaks under a right-to-left locale
 * where the class lint cannot see it; a physical class (`ml-`, `text-left`,
 * …) is the lint's (`better-tailwindcss/enforce-logical-properties`).
 *
 * 1. An inline style names the logical property (`paddingInlineStart`), not
 *    the physical one (`paddingLeft`). Files `exclude` matches are skipped
 *    (the generated shadcn primitives, where a hand edit would be
 *    overwritten), and so are comments.
 * 2. An icon whose glyph points along the inline axis (`ChevronLeft`,
 *    `ArrowRight`, …) carries `rtl:rotate-180`, since logical padding mirrors
 *    the box, not the glyph. Every file is read, generated ones included,
 *    because regeneration drops the class.
 *
 * @packageDocumentation
 */
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

/** Inline styles the class rule can't see: `style={{ paddingLeft: … }}`. */
const PHYSICAL_STYLE =
  /(?<![\w-])(?:padding|margin|border)(?:Left|Right)(?=\s*:)/g

/**
 * Icons whose glyph points along the inline axis. Vertical ones are absent on
 * purpose: the block axis does not flip. `Left`/`Right` in the name covers
 * lucide's Chevron, Arrow, Caret, Move, CircleArrow, SquareArrow and Corner
 * families without listing every icon.
 */
const DIRECTIONAL_ICON =
  /<((?:Chevron|Arrow|Caret|Move|CircleArrow|SquareArrow|CornerUp|CornerDown)[A-Za-z]*?(?:Left|Right)[A-Za-z]*)\b/g

/** The classes that mirror an icon: a 180° turn or a horizontal flip. */
const MIRRORED = /rtl:(-?rotate-180|scale-x-\[?-1\]?)/

const walk = (dir) =>
  globSync(['**/*.{ts,tsx}', '**/.*/**/*.{ts,tsx}'], { cwd: dir })
    .sort()
    .map((file) => path.join(dir, file))

/**
 * Returns the physical inline styles and the unmirrored directional icons
 * under `root`.
 *
 * @param {{ root: string | string[], exclude?: RegExp[], cwd?: string }} options
 *   `root` is one directory or several; `exclude` removes files from rule 1
 *   only (paths relative to `cwd`).
 * @returns {{ physical: { file: string, line: number, found: string, fix: string }[], icons: { file: string, line: number, icon: string }[] }}
 */
const checkLogicalProperties = ({
  root,
  exclude = [],
  cwd = process.cwd(),
}) => {
  const allFiles = (Array.isArray(root) ? root : [root])
    .flatMap((dir) => walk(path.resolve(cwd, dir)))
    .map((file) => path.relative(cwd, file))
    .sort()
  const rule1Files = allFiles.filter(
    (file) => !exclude.some((pattern) => pattern.test(file)),
  )

  const icons = []
  for (const file of allFiles) {
    const text = readFileSync(path.resolve(cwd, file), 'utf8')
    DIRECTIONAL_ICON.lastIndex = 0
    let match
    while ((match = DIRECTIONAL_ICON.exec(text)) !== null) {
      // A JSX element spans lines: read to the end of its opening tag.
      const end = text.indexOf('>', match.index)
      const element = text.slice(match.index, end === -1 ? undefined : end + 1)
      if (MIRRORED.test(element)) continue
      icons.push({
        file,
        icon: match[1],
        line: text.slice(0, match.index).split('\n').length,
      })
    }
  }

  const physical = []
  for (const file of rule1Files) {
    const lines = readFileSync(path.resolve(cwd, file), 'utf8').split('\n')
    let inBlockComment = false

    lines.forEach((line, index) => {
      let code = line

      if (inBlockComment) {
        const end = line.indexOf('*/')
        if (end === -1) return
        code = line.slice(end + 2)
        inBlockComment = false
      }

      const open = code.lastIndexOf('/*')
      const close = code.lastIndexOf('*/')
      if (open > close) {
        inBlockComment = true
        code = code.slice(0, open)
      }

      code = code.replace(/\/\/.*$/, '')

      PHYSICAL_STYLE.lastIndex = 0
      const match = PHYSICAL_STYLE.exec(code)
      if (match) {
        physical.push({
          file,
          fix: 'the *InlineStart / *InlineEnd property',
          found: match[0],
          line: index + 1,
        })
      }
    })
  }

  return { icons, physical }
}

/** Runs the check as a script: prints a report, exits non-zero on failure. */
export const runLogicalPropertiesCheck = (options) => {
  const { icons, physical } = checkLogicalProperties(options)

  if (physical.length === 0 && icons.length === 0) {
    console.log(
      'RTL: no physical inline styles, and every inline-axis icon is mirrored.',
    )
    return
  }

  if (physical.length > 0) {
    console.error(
      `\n${physical.length} physical inline style(s) found. These break under an RTL locale:\n`,
    )
    for (const p of physical)
      console.error(`  ${p.file}:${p.line}  ${p.found}  ->  use ${p.fix}`)
    console.error('\nLogical equivalents mirror themselves under RTL.\n')
  }

  if (icons.length > 0) {
    console.error(
      `\n${icons.length} directional icon(s) without an RTL mirror. The box mirrors under RTL; the glyph does not:\n`,
    )
    for (const p of icons)
      console.error(
        `  ${p.file}:${p.line}  <${p.icon}>  ->  add className="rtl:rotate-180"`,
      )
    console.error(
      '\nIf an icon is genuinely not directional, narrow the DIRECTIONAL_ICON pattern\n' +
        'in @pravahaone/theme/check/rtl rather than adding a stray rtl: class.\n',
    )
  }

  process.exit(1)
}
