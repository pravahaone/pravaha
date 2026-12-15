/**
 * A check that `next/font` loaders are called with literal options only.
 * The loaders are a compile-time transform: the bundler reads the argument
 * object from the syntax tree and never runs it, so a variable, a call or a
 * spread fails `next build` with "Font loader values must be explicitly
 * written literals", after `tsc` and every test have passed. It matches the
 * one shape written, a loader called with one object literal, with a regular
 * expression; anything else in a font loader is itself the error.
 *
 * @packageDocumentation
 */
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import process from 'node:process'

const isLiteral = (value) =>
  /^(true|false|\[[^\]]*\]|'[^']*'|"[^"]*"|-?\d+(\.\d+)?)$/.test(value)

/**
 * Returns the loader options in `files` that are not literals, and the files
 * it could not read.
 *
 * @param {{ files: string[], loaders: string[], cwd?: string }} options
 *   `loaders` are the exact loader names in use (`Inter`, `Source_Serif_4`),
 *   listed explicitly so an ordinary function call named like a font is not
 *   mistaken for one.
 * @returns {{ problems: { file: string, loader: string, option: string, value: string }[], unreadable: string[] }}
 */
const checkFontLiterals = ({ files, loaders, cwd = process.cwd() }) => {
  const problems = []
  const unreadable = []
  const pattern = new RegExp(
    `\\b(${loaders.join('|')})\\(\\{([\\s\\S]*?)\\n\\}\\)`,
    'g',
  )

  for (const file of files) {
    let source
    try {
      source = readFileSync(file, 'utf8')
    } catch {
      unreadable.push(file)
      continue
    }

    for (const [, loader, body] of source.matchAll(pattern)) {
      for (const line of body.split('\n')) {
        const trimmed = line.trim()
        if (
          trimmed.startsWith('//') ||
          trimmed.startsWith('*') ||
          trimmed.startsWith('/*')
        ) {
          continue
        }

        const match = /^\s*([A-Za-z]+):\s*(.+?),?\s*$/.exec(line)
        if (!match) continue

        const [, option, rawValue] = match
        const value = rawValue.trim().replace(/,$/, '')
        if (!isLiteral(value)) {
          problems.push({ file: relative(cwd, file), loader, option, value })
        }
      }
    }
  }

  return { problems, unreadable }
}

/** Runs the check as a script: prints a report, exits non-zero on failure. */
export const runFontLiteralsCheck = (options) => {
  const { problems, unreadable } = checkFontLiterals(options)

  for (const file of unreadable) {
    console.error(`Cannot read ${file}. Has it moved? Update the files list.`)
  }
  for (const { file, loader, option, value } of problems) {
    console.error(
      `${file}: ${loader}({ ${option}: ${value} }) is not a literal.\n` +
        `  next/font evaluates this at build time and will fail with\n` +
        `  "Font loader values must be explicitly written literals."`,
    )
  }

  const failures = problems.length + unreadable.length
  if (failures > 0) {
    console.error(`\n${failures} font loader problem(s). See above.`)
    process.exit(1)
  }

  console.log('Font loader values are all literals.')
}
