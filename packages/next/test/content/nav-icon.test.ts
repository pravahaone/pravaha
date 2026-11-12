import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { NAV_ICON_VALUES } from '@pravahaone/payload-content/lib'

/**
 * Content's icon list stays free of `lucide-react`, so it can drift from
 * the component map with no symptom but an icon that fails to render; these
 * tests read the component's source rather than import it.
 */

const navIconSource = () =>
  readFileSync(
    new URL('../../src/content/site/nav-icon.tsx', import.meta.url),
    'utf8',
  )

/**
 * Strips comments so an assertion cannot trip on prose: `nav-icon.tsx`'s
 * comment on why the footer may use `lucide-react/dynamic` names the
 * forbidden string. Crude, with no string awareness, which holds while
 * `nav-icon.tsx` has no `//` inside a string.
 */
const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('the list and the component map cannot drift', () => {
  /** Names listed inside a `{ ... }` block delimited by two markers. */
  const namesBetween = (start: string, end: string): string[] => {
    const source = navIconSource()

    const from = source.indexOf(start)
    const to = source.indexOf(end, from + start.length)

    // Asserted rather than tolerated: a marker that no longer matches would make
    // every check below pass against an empty list.
    expect(from).toBeGreaterThan(-1)
    expect(to).toBeGreaterThan(from)

    return (
      source
        .slice(from + start.length, to)
        .match(/^\s{2}(\w+),$/gm)
        ?.map((line) => line.trim().replace(',', '')) ?? []
    )
  }

  const importedNames = () =>
    namesBetween('import {\n', "\n} from 'lucide-react'")

  const mappedNames = () =>
    namesBetween(
      'const ICONS: Record<string, LucideIcon> = {\n',
      '\n}\n\n/** Exported for the test',
    )

  it('imports every listed icon in NavIcon.tsx', () => {
    const imported = new Set(importedNames())

    expect(imported.size).toBe(NAV_ICON_VALUES.length)
    expect(NAV_ICON_VALUES.filter((name) => !imported.has(name))).toEqual([])
  })

  it('maps every listed icon', () => {
    const mapped = new Set(mappedNames())

    expect(NAV_ICON_VALUES.filter((name) => !mapped.has(name))).toEqual([])
  })

  it('has no icon in the map that is absent from NAV_ICONS', () => {
    // A component nobody can select is dead weight in the bundle. `known`
    // widens the literal union, or `.includes()` refuses an arbitrary string.
    const known: readonly string[] = NAV_ICON_VALUES

    const orphans = mappedNames().filter((name) => !known.includes(name))

    expect(orphans).toEqual([])
  })

  it('uses named imports, never a dynamic namespace lookup', () => {
    // `(Icons as never)[name]` or an `import()` built from the stored string
    // defeats tree-shaking, so the bundler keeps every icon; `nav-icon.tsx`
    // says why the footer's dynamic icon differs. Comments are stripped first,
    // since the one stating the rule names the pattern.
    const source = stripComments(navIconSource())

    expect(source).not.toContain('lucide-react/dynamic')
    expect(source).not.toMatch(/import\s*\(/)
    expect(source).toContain("} from 'lucide-react'")
  })
})
