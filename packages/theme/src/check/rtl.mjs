/**
 * Guard against directional styling that breaks under an RTL locale.
 *
 * Two rules with different scopes:
 *
 * 1. Physical utilities (`ml-`, `pl-`, `left-`, `text-left`, …) must be their
 *    logical equivalents (`ms-`, `ps-`, `start-`, `text-start`). Generated
 *    shadcn primitives are excluded: they are regenerated with `rtl: true`, so
 *    regeneration fixes them and a hand edit would be overwritten.
 * 2. Icons whose glyph points along the inline axis (`ChevronLeft`,
 *    `ArrowRight`, …) must carry `rtl:rotate-180`. Logical padding mirrors the
 *    box, not the glyph. This rule is NOT excluded for generated primitives,
 *    because regeneration silently drops the class.
 *
 * Comments are skipped by tracking block-comment state, not by line prefix:
 * a checker that flags its own documentation gets switched off.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const REPLACEMENTS = [
  [/(?<![\w-])-?ml-[\w./[\]-]+/g, 'ms-*'],
  [/(?<![\w-])-?mr-[\w./[\]-]+/g, 'me-*'],
  [/(?<![\w-])-?pl-[\w./[\]-]+/g, 'ps-*'],
  [/(?<![\w-])-?pr-[\w./[\]-]+/g, 'pe-*'],
  [/(?<![\w-])-?left-[\w./[\]-]+/g, 'start-*'],
  [/(?<![\w-])-?right-[\w./[\]-]+/g, 'end-*'],
  [/(?<![\w-])text-left(?![\w-])/g, 'text-start'],
  [/(?<![\w-])text-right(?![\w-])/g, 'text-end'],
  [/(?<![\w-])border-l(?![\w-])/g, 'border-s'],
  [/(?<![\w-])border-r(?![\w-])/g, 'border-e'],
  [/(?<![\w-])rounded-l(?![\w-])/g, 'rounded-s'],
  [/(?<![\w-])rounded-r(?![\w-])/g, 'rounded-e'],
  // Inline styles the class rules can't see: `style={{ paddingLeft: … }}`.
  [
    /(?<![\w-])(?:padding|margin|border)(?:Left|Right)(?=\s*:)/g,
    'the *InlineStart / *InlineEnd property',
  ],
]

/**
 * Icons whose glyph points along the inline axis. Vertical ones are absent on
 * purpose: the block axis does not flip. `Left`/`Right` in the name covers
 * lucide's Chevron, Arrow, Caret, Move, CircleArrow, SquareArrow and Corner
 * families without listing every icon.
 */
const DIRECTIONAL_ICON =
  /<((?:Chevron|Arrow|Caret|Move|CircleArrow|SquareArrow|CornerUp|CornerDown)[A-Za-z]*?(?:Left|Right)[A-Za-z]*)\b/g

/** Either mirroring spelling counts. */
const MIRRORED = /rtl:(-?rotate-180|scale-x-\[?-1\]?)/

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.tsx?$/.test(entry)) out.push(full)
  }
  return out
}

/**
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

      for (const [pattern, fix] of REPLACEMENTS) {
        pattern.lastIndex = 0
        const match = pattern.exec(code)
        if (match)
          physical.push({ file, fix, found: match[0], line: index + 1 })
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
      'RTL: no physical directional utilities, and every inline-axis icon is mirrored.',
    )
    return
  }

  if (physical.length > 0) {
    console.error(
      `\n${physical.length} physical directional utility/utilities found. These break under an RTL locale:\n`,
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
