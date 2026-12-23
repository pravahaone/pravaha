import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { writeTemplate } from '../scripts/template'
import { ROOT } from './reach'

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BOX = mkdtempSync(join(tmpdir(), 'pravaha-cli-'))
// Where a package manager puts the package: Node treats a file under
// `node_modules` more strictly than one in a workspace.
const INSTALLED = join(BOX, 'node_modules/@pravahaone/create')
const OUTSIDE = join(BOX, 'outside')

beforeAll(() => {
  // The package's build, into the box: the compile, then the template.
  execFileSync(
    join(PACKAGE, 'node_modules/.bin/swc'),
    [
      './src',
      '-d',
      join(INSTALLED, 'dist'),
      '--config-file',
      '.swcrc',
      '--strip-leading-paths',
    ],
    { cwd: PACKAGE, stdio: 'pipe' },
  )
  writeTemplate(ROOT, join(INSTALLED, 'dist/template'))
  copyFileSync(join(PACKAGE, 'package.json'), join(INSTALLED, 'package.json'))
  mkdirSync(OUTSIDE)
}, 30_000)
afterAll(() => rmSync(BOX, { force: true, recursive: true }))

const run = (...args: string[]) =>
  execFileSync(
    process.execPath,
    [join(INSTALLED, 'dist/cli.js'), ...args, '--yes', '--timezone', 'UTC'],
    { cwd: OUTSIDE, encoding: 'utf8', stdio: 'pipe' },
  )

describe('the command line outside a workspace', () => {
  it('names, as its usage, the commands a person runs and not its own file', () => {
    let printed = ''
    try {
      execFileSync(process.execPath, [join(INSTALLED, 'dist/cli.js')], {
        cwd: OUTSIDE,
        encoding: 'utf8',
        stdio: 'pipe',
      })
    } catch (error) {
      printed = (error as { stdout: string }).stdout
    }
    expect(printed.split('\n').slice(0, 2)).toEqual([
      'Usage: npm create @pravahaone <directory> -- [options]',
      '       pnpm create @pravahaone <directory> [options]',
    ])
    expect(printed).not.toContain('create-pravahaone')
  })

  it('names the package where it refuses, and not its own file', () => {
    let printed = ''
    try {
      execFileSync(
        process.execPath,
        [join(INSTALLED, 'dist/cli.js'), 'refused', '--timezone', 'Nowhere'],
        { cwd: OUTSIDE, encoding: 'utf8', stdio: 'pipe' },
      )
    } catch (error) {
      printed = (error as { stderr: string }).stderr
    }
    expect(printed).toBe('@pravahaone/create: Nowhere is not a time zone.\n')
  })

  it('writes a site into the folder named, at its own version', () => {
    const output = run('first')
    expect(output).toMatch(/Wrote \d+ files for .+ into first\.\n/)
    const read = (path: string) =>
      JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')) as {
        dependencies: Record<string, string>
        name: string
        version: string
      }
    const site = read(join(OUTSIDE, 'first'))
    expect(site.name).toBe('first')
    expect(site.dependencies['@pravahaone/core']).toBe(
      `^${read(PACKAGE).version}`,
    )
  })

  it('says how to go on in the site’s own folder, with no filter', () => {
    const output = run('second')
    expect(output).toContain(
      [
        'Next:',
        '  cd second',
        '  pnpm install',
        '  pnpm payload access:check --prune',
        '  pnpm payload generate:types',
        '  pnpm payload migrate:regenerate',
        '  pnpm payload migrate',
        '  pnpm dev',
        '',
      ].join('\n'),
    )
    expect(output).toContain(
      '  pnpm payload users:grant-role you@example.org core:superuser\n',
    )
    expect(output).not.toContain('--filter')
  })

  it('says to set the password while the address holds its placeholder', () => {
    const placeholder = run('fourth')
    expect(placeholder).toContain(
      'DATABASE_URL in .env.local still holds the placeholder <password>.',
    )
    expect(placeholder.indexOf('placeholder <password>')).toBeLessThan(
      placeholder.indexOf('Next:'),
    )
    const given = run(
      'fifth',
      '--db-connection-string',
      'postgres://site:secret@127.0.0.1:5432/fifth',
    )
    expect(given).not.toContain('placeholder')
    // What `.env.local` sets, the two access files by name, and the guides.
    expect(given).toContain(
      "the site's address in development (NEXT_PUBLIC_SERVER_URL);",
    )
    expect(given).toContain(
      'The two access files (access-check.json, access-endpoints.json) list',
    )
    expect(given.trimEnd().split('\n').at(-1)).toBe(
      'The guides are at https://pravahaone.github.io/pravaha/.',
    )
  })

  it('takes piped answers in order, and ends on one it refuses', () => {
    const cli = join(INSTALLED, 'dist/cli.js')
    // Modules, languages, default language, time zone, currency, brand
    // color, database, agents.
    const output = execFileSync(process.execPath, [cli, 'sixth'], {
      cwd: OUTSIDE,
      encoding: 'utf8',
      input: ['', 'en,es', 'es', 'UTC', 'eur', '', '', 'n', ''].join('\n'),
      stdio: 'pipe',
    })
    expect(output).toMatch(/Wrote \d+ files for .+ into sixth\.\n/)
    const config = readFileSync(
      join(OUTSIDE, 'sixth/src/pravaha.config.ts'),
      'utf8',
    )
    expect(config).toContain("defaultLocale: 'es'")
    expect(config).toContain("timezone: 'UTC'")
    expect(config).toContain("currency: 'EUR'")

    const end = (args: string[], input: string) => {
      try {
        execFileSync(process.execPath, [cli, ...args], {
          cwd: OUTSIDE,
          encoding: 'utf8',
          input,
          stdio: 'pipe',
        })
        return 'no failure'
      } catch (error) {
        return (error as { stderr: string }).stderr
      }
    }
    // A refused line is never asked for again: the lines after it are the
    // answers to the questions after it, and no default stands in for it.
    expect(
      end(
        ['seventh', '--timezone', 'UTC'],
        ['', 'en_US', 'en', 'EUR', ''].join('\n'),
      ),
    ).toContain('@pravahaone/create: en_US are not language codes.')
    expect(end(['seventh', '--timezone', 'UTC'], 'reservaton\n')).toContain(
      '@pravahaone/create: no module named reservaton.',
    )
    expect(
      end(
        ['seventh', '--timezone', 'UTC'],
        ['', 'en', 'en', 'dollars'].join('\n'),
      ),
    ).toContain('@pravahaone/create: DOLLARS is not a currency code.')
    expect(end(['seventh', '--timezone', 'Mars/Olympus'], '')).toContain(
      '@pravahaone/create: Mars/Olympus is not a time zone.',
    )
    expect(existsSync(join(OUTSIDE, 'seventh'))).toBe(false)
  })

  it('refuses an empty list of languages, as an answer and as a flag', () => {
    const cli = join(INSTALLED, 'dist/cli.js')
    const refused = [
      // Modules, then the languages.
      { args: ['eighth', '--timezone', 'UTC'], input: ['', ','].join('\n') },
      ...[',', ''].map((empty) => ({
        args: ['eighth', '--yes', '--timezone', 'UTC', '--locales', empty],
        input: '',
      })),
    ]
    for (const { args, input } of refused) {
      let stderr = 'no failure'
      try {
        execFileSync(process.execPath, [cli, ...args], {
          cwd: OUTSIDE,
          encoding: 'utf8',
          input,
          stdio: 'pipe',
        })
      } catch (error) {
        ;({ stderr } = error as { stderr: string })
      }
      expect(stderr).toContain(
        '@pravahaone/create: the site needs at least one language (--locales).',
      )
    }
    expect(existsSync(join(OUTSIDE, 'eighth'))).toBe(false)
  })

  it('writes into the folder it runs in when that is the one named', () => {
    mkdirSync(join(OUTSIDE, 'third'))
    const output = execFileSync(
      process.execPath,
      [join(INSTALLED, 'dist/cli.js'), '.', '--yes', '--timezone', 'UTC'],
      { cwd: join(OUTSIDE, 'third'), encoding: 'utf8', stdio: 'pipe' },
    )
    expect(output).toMatch(/ into third\.\n/)
    expect(output).toContain('Next:\n  pnpm install\n')
  })
})
