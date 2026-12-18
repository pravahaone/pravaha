import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The theme page names an import path of `@pravahaone/ui` and a class for a
 * button over a photo. Both exist: the path resolves through the package's
 * `exports`, and the class is one the theme declares.
 */

const root = fileURLToPath(new URL('../../../', import.meta.url))
const page = readFileSync(`${root}apps/docs/content/docs/theme.mdx`, 'utf8')
const uiPackage = JSON.parse(
  readFileSync(`${root}packages/ui/package.json`, 'utf8'),
) as { exports: Record<string, string> }

/** Resolves `@pravahaone/ui/<sub>` through the package's export patterns. */
const resolveUi = (sub: string): null | string => {
  for (const [key, target] of Object.entries(uiPackage.exports)) {
    if (!key.includes('*')) {
      if (key === `./${sub}`) return target
      continue
    }
    const [head, tail] = key.split('*')
    const wanted = `./${sub}`
    if (wanted.startsWith(head!) && wanted.endsWith(tail!)) {
      const middle = wanted.slice(head!.length, wanted.length - tail!.length)
      if (middle.includes('/')) continue
      return target.replace('*', middle)
    }
  }
  return null
}

/** Every `--color-<name>` the theme declares, so `bg-<name>` is a class. */
const themeColors = (): Set<string> => {
  const names = new Set<string>()
  const dir = `${root}packages/theme/src/css`
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.css')) continue
    const text = readFileSync(`${dir}/${file}`, 'utf8')
    for (const [, name] of text.matchAll(/--color-([a-z0-9-]+)\s*:/g)) {
      names.add(name!)
    }
  }
  return names
}

describe('the theme page and the on-media button', () => {
  it('names an import path that resolves to a file', () => {
    const paths = [
      ...page.matchAll(/`@pravahaone\/ui\/(components\/[a-z0-9/-]+)`/g),
    ].map(([, sub]) => sub!)
    expect(paths.length, 'the page names a ui component path').toBeGreaterThan(
      0,
    )
    for (const sub of paths) {
      const target = resolveUi(sub)
      expect
        .soft(
          target !== null && existsSync(`${root}packages/ui/${target}`),
          `@pravahaone/ui/${sub} (theme.mdx) resolves to ${target ?? 'no export'}, which is not a file`,
        )
        .toBe(true)
    }
  })

  it('names a class the theme declares', () => {
    const colors = themeColors()
    const classes = [...page.matchAll(/`bg-([a-z0-9-]+-on-media)`/g)].map(
      ([, name]) => name!,
    )
    expect(
      classes.length,
      'the page names an on-media bg class',
    ).toBeGreaterThan(0)
    for (const name of classes) {
      expect
        .soft(
          colors.has(name),
          `bg-${name} (theme.mdx) has no --color-${name} in the theme`,
        )
        .toBe(true)
    }
  })
})
