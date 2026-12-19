import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** The key of `renderers.ts` a renderer draws, and the export that draws it. */
type Renderer = {
  export: string
  key: string
  kind: 'blocks' | 'heros' | 'listingViews'
  /** A listing view's variant; `default` is the view's own renderer. */
  variant?: string
}

type Item = {
  dependencies?: string[]
  files: { path: string; target: string }[]
  meta?: { renderer?: Renderer }
  name: string
}

/** A renderer the site owns: where its copy is imported from. */
export type OwnedRenderer = Renderer & { module: string }

/**
 * What owning renderers adds to a site: files to copy, packages to list, and
 * entries for `renderers.ts`.
 */
export type Owned = {
  dependencies: string[]
  files: { from: string; to: string }[]
  renderers: OwnedRenderer[]
}

/**
 * Returns the registry's renderers: its items that say which key of
 * `renderers.ts` they draw.
 */
export const readRenderers = (root: string): Item[] =>
  (
    JSON.parse(readFileSync(join(root, 'registry.json'), 'utf8')) as {
      items: Item[]
    }
  ).items.filter((item) => item.meta?.renderer)

/** An import of types alone, and the package it names. */
const TYPE_ONLY =
  /import type\s[^;'"]*?from\s+['"]((?:@[^/'"]+\/)?[^./'"@][^/'"]*)[^'"]*['"]/g

/**
 * Returns the packages the file at `path` imports for their types alone. The
 * registry lists what a file runs with, and a copy type-checks only with
 * these installed too.
 */
const readTypeOnlyPackages = (path: string): string[] =>
  [...readFileSync(path, 'utf8').matchAll(TYPE_ONLY)].map(([, name]) => name!)

/**
 * Returns the renderers named, from the workspace's `registry.json` at
 * `root`: each item's files, copied to their registry `target` under the
 * app's `src` with their imports of Pravaha's kit kept, and what
 * `renderers.ts` names. Throws on a name that is no renderer, listing them.
 */
export const resolveOwnedRenderers = (
  names: readonly string[],
  root: string,
): Owned => {
  const offered = readRenderers(root)
  const unknown = names.filter(
    (name) => !offered.some((item) => item.name === name),
  )
  if (unknown.length > 0) {
    throw new Error(
      `${unknown.join(', ')}: not a renderer to own. The renderers: ${offered.map((item) => item.name).join(', ')}.`,
    )
  }
  const chosen = offered.filter((item) => names.includes(item.name))
  const files = new Map<string, string>()
  for (const item of chosen) {
    for (const file of item.files)
      files.set(join('src', file.target), file.path)
  }
  return {
    dependencies: [
      ...new Set([
        ...chosen.flatMap((item) => item.dependencies ?? []),
        ...[...files.values()].flatMap((path) =>
          readTypeOnlyPackages(join(root, path)),
        ),
      ]),
    ].sort(),
    files: [...files].map(([to, from]) => ({ from, to })),
    renderers: chosen.map((item) => ({
      ...item.meta!.renderer!,
      module: `@/${item.files[0]!.target.replace(/\.tsx?$/, '')}`,
    })),
  }
}

/** No renderer owned. */
export const NOTHING_OWNED: Owned = {
  dependencies: [],
  files: [],
  renderers: [],
}
