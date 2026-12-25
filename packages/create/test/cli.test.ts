import { execFileSync, spawnSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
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
// The same command line under the name without the scope, and the link a
// package manager makes to it.
const UNSCOPED = join(BOX, 'node_modules/create-pravahaone')
const LINK = join(BOX, 'node_modules/.bin/create-pravahaone')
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
  cpSync(resolve(PACKAGE, '../create-pravahaone'), UNSCOPED, {
    filter: (path) => !path.includes('node_modules/@pravahaone'),
    recursive: true,
  })
  mkdirSync(dirname(LINK))
  symlinkSync('../create-pravahaone/create-pravahaone.js', LINK)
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

  it('names the commands without the scope when it was started by one', () => {
    for (const file of [LINK, join(UNSCOPED, 'create-pravahaone.js')]) {
      const start = (...args: string[]) =>
        spawnSync(process.execPath, [file, ...args], {
          cwd: OUTSIDE,
          encoding: 'utf8',
        })
      const usage = start()
      expect(usage.status).toBe(1)
      expect(usage.stdout.split('\n').slice(0, 4)).toEqual([
        'Usage: npm create pravahaone <directory> -- [options]',
        '       pnpm create pravahaone <directory> [options]',
        '       npx create-pravahaone <directory> [options]',
        '',
      ])
      expect(usage.stdout).not.toContain('@pravahaone')
      expect(start('refused', '--timezone', 'Nowhere').stderr).toBe(
        'create-pravahaone: Nowhere is not a time zone.\n',
      )
    }
    const site = spawnSync(
      process.execPath,
      [LINK, 'unscoped', '--yes', '--timezone', 'UTC'],
      { cwd: OUTSIDE, encoding: 'utf8' },
    )
    expect(site.stdout).toMatch(/Wrote \d+ files for .+ into unscoped\.\n/)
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
    expect(site.dependencies['@pravahaone/core']).toBe(read(PACKAGE).version)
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
      'The guides are at https://pravahaone.dev/pravaha/.',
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
    ).toContain(
      '@pravahaone/create: en_US: not a language code. Use codes such as en or pt-BR.',
    )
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

  /** Runs the command line with `input`, at a terminal or with it piped in. */
  const answer = (args: string[], input: string[], terminal = true) => {
    const { status, stderr, stdout } = spawnSync(
      process.execPath,
      [
        // Standard input is a pipe here: only what the terminal says of
        // itself is put on.
        ...(terminal
          ? ['--import', 'data:text/javascript,process.stdin.isTTY=true']
          : []),
        join(INSTALLED, 'dist/cli.js'),
        ...args,
      ],
      { cwd: OUTSIDE, encoding: 'utf8', input: input.join('\n') },
    )
    return { status, stderr, stdout }
  }
  const countOf = (text: string, part: string) => text.split(part).length - 1

  it('asks a refused question again at a terminal, with the reason', () => {
    const { status, stderr, stdout } = answer(
      ['asked-again'],
      [
        ...['reservaton', ''],
        ...[',', 'en_US', 'en,es'],
        ...['fr', 'es'],
        ...['', 'Mars/Olympus', 'UTC'],
        ...['dollars', 'eur'],
        ...['blue', '#ffff00', '#1d4ed8'],
        ...['', 'n', ''],
      ],
    )
    expect(stderr.split('\n').slice(0, 9)).toEqual([
      'no module named reservaton.',
      'the site needs at least one language (--locales).',
      'en_US: not a language code. Use codes such as en or pt-BR.',
      "the default language (fr) must be one of the site's languages: en, es.",
      'the site needs its time zone (--timezone).',
      'Mars/Olympus is not a time zone.',
      'DOLLARS is not a currency code.',
      'blue is not a color: give #rrggbb, or OKLCH as L,C,H.',
      'Contrast failures in "asked-again":',
    ])
    expect(status).toBe(0)
    expect(countOf(stdout, 'Modules (')).toBe(2)
    expect(countOf(stdout, 'Brand color')).toBe(3)
    expect(countOf(stdout, 'PostgreSQL connection string')).toBe(1)
    const config = readFileSync(
      join(OUTSIDE, 'asked-again/src/pravaha.config.ts'),
      'utf8',
    )
    expect(config).toContain("defaultLocale: 'es'")
    expect(config).toContain("currency: 'EUR'")
  })

  it('ends at a refused answer that is piped in, or the last of a terminal', () => {
    const brand = ['', 'en', 'en', 'UTC', 'USD', '#ffff00', '', 'n', '']
    const piped = answer(['refused'], brand, false)
    expect(piped.status).toBe(1)
    expect(piped.stderr).toMatch(/^@pravahaone\/create: Contrast failures/)
    // It ends at that question, not after the last.
    expect(piped.stdout).not.toContain('PostgreSQL connection string')

    const ended = answer(['refused', '--modules', ''], ['en', 'en'])
    expect(ended.status).toBe(1)
    expect(ended.stderr).toBe(
      '@pravahaone/create: the site needs its time zone (--timezone).\n',
    )
    expect(existsSync(join(OUTSIDE, 'refused'))).toBe(false)
  })

  it('refuses an option it cannot use before it asks anything', () => {
    for (const [args, reason] of [
      [['--own', 'content-renderer-nothing'], 'not a renderer to own'],
      [['--brand', '#ffff00'], 'Contrast failures'],
      [['--locales', ','], 'the site needs at least one language'],
      [['--currency', 'dollars'], 'DOLLARS is not a currency code.'],
      [['--timezone', 'Nowhere'], 'Nowhere is not a time zone.'],
      [
        ['--default-locale', 'e_n'],
        'e_n: not a language code. Use codes such as en or pt-BR.',
      ],
      [
        ['--locales', 'en,en_US,pt-br,e_n'],
        'en_US, e_n: not a language code. Use codes such as en or pt-BR.',
      ],
      [
        ['--locales', 'en', '--default-locale', 'es'],
        "the default language (es) must be one of the site's languages: en.",
      ],
      [
        ['--modules', 'store', '--stays'],
        '--stays needs the reservation module.',
      ],
    ] as const) {
      const { status, stderr, stdout } = answer(['refused', ...args], [])
      expect(stderr).toContain(reason)
      expect(stdout).toBe('')
      expect(status).toBe(1)
    }
    expect(existsSync(join(OUTSIDE, 'refused'))).toBe(false)
  })

  it('names an option it does not know in one line, and points to --help', () => {
    const unknown = answer(['refused', '--colour', 'red'], [])
    expect(unknown.stderr).toBe(
      "@pravahaone/create: Unknown option '--colour'. See --help.\n",
    )
    expect(unknown.status).toBe(1)
    const bare = answer(['refused', '--timezone'], [])
    expect(bare.stderr).toBe(
      "@pravahaone/create: Option '--timezone <value>' argument missing. See --help.\n",
    )
    expect(bare.status).toBe(1)
    expect(answer(['--help'], []).stdout).toContain('-h, --help')
  })

  it('asks nothing with --yes, at a terminal too', () => {
    const { status, stdout } = answer(
      ['all-defaults', '--yes', '--timezone', 'UTC'],
      ['store'],
    )
    expect(status).toBe(0)
    expect(stdout.trimStart()).toMatch(/^Wrote \d+ files/)
    const config = readFileSync(
      join(OUTSIDE, 'all-defaults/src/pravaha.config.ts'),
      'utf8',
    )
    expect(config).toContain("currency: 'USD'")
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
