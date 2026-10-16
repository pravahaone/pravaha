/**
 * A check for colors written outside the theme, which no palette, dark mode
 * or identity reaches: a class from Tailwind's palette (`zinc-500`,
 * `blue-600/40`, `bg-white`, `from-black/75`, under any variant) or a hex
 * color in a string or a style (`'#3b82f6'`, `"#fff"`). A component draws
 * with theme tokens instead (`bg-surface`, `text-ink-muted`, `border-brand`).
 * Comments are skipped, so documentation that names a refused class is not
 * reported.
 *
 * A line that must keep a literal color (a QR code's quiet zone, a printed
 * page) says why with `// color: <reason>` (or `/* color: <reason> *\/`)
 * on the line or the line above, and is not counted.
 *
 * @packageDocumentation
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const HUES =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'

const PROPERTIES =
  'bg|text|border|border-[trblxyse]|ring|ring-offset|outline|divide|from|via|to|fill|stroke|decoration|placeholder|caret|accent|shadow'

/** A class from Tailwind's palette: a hue and a shade, or white and black. */
const PALETTE_CLASS = new RegExp(
  `(?<![\\w-])(?:${PROPERTIES})-(?:(?:${HUES})-(?:50|[1-9]00|950)|white|black)(?:\\/[\\w.[\\]]+)?(?![\\w-])`,
  'g',
)

/** A hex color standing alone in a string or a value: `'#fff'`, `#3b82f6;`. */
const HEX_COLOR =
  /(?<=['"`(\s:,])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?=['"`)\s;,])/g

/** Where a line keeps a literal color on purpose, and says why. */
const EXEMPT = /(?:\/\/|\/\*)\s*color:\s*\S/

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.next')
      continue
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.tsx?$/.test(entry) && !entry.endsWith('.d.ts')) out.push(full)
  }
  return out
}

/**
 * Returns the literal colors in the source under `root`.
 *
 * @param {{ root: string | string[], exclude?: RegExp[], cwd?: string }} options
 *   `root` is one directory or several; `exclude` removes files (paths
 *   relative to `cwd`).
 * @returns {{ file: string, line: number, found: string }[]}
 */
export const checkLiteralColors = ({
  root,
  exclude = [],
  cwd = process.cwd(),
}) => {
  const files = (Array.isArray(root) ? root : [root])
    .flatMap((dir) => {
      try {
        return walk(path.resolve(cwd, dir))
      } catch {
        return []
      }
    })
    .map((file) => path.relative(cwd, file))
    .filter((file) => !exclude.some((pattern) => pattern.test(file)))
    .sort()

  const findings = []
  for (const file of files) {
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
      if (EXEMPT.test(line) || EXEMPT.test(lines[index - 1] ?? '')) return
      code = code.replace(/\/\*.*?\*\//g, '').replace(/(^|[^:])\/\/.*$/, '$1')
      for (const pattern of [PALETTE_CLASS, HEX_COLOR]) {
        pattern.lastIndex = 0
        let match
        while ((match = pattern.exec(code)) !== null) {
          findings.push({ file, found: match[0], line: index + 1 })
        }
      }
    })
  }
  return findings
}
