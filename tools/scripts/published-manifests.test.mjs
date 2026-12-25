// The lint and TypeScript configs under `tools/` are not published, so the
// root manifest lists them, never a package under `packages/`: npm serves a
// package's whole manifest, its development dependencies with it.

import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const root = path.resolve(import.meta.dirname, '../../packages')
const packages = readdirSync(root)
  .map((dir) => path.join(root, dir, 'package.json'))
  .filter((file) => existsSync(file))
  .map((file) => ({ manifest: JSON.parse(readFileSync(file, 'utf8')) }))

test('no published manifest names a private package of this repository', () => {
  const tools = path.join(root, '../tools')
  const unpublished = readdirSync(tools)
    .map((dir) => path.join(tools, dir, 'package.json'))
    .filter((file) => existsSync(file))
    .map((file) => JSON.parse(readFileSync(file, 'utf8')).name)
  assert.ok(unpublished.length > 0)
  const found = packages.flatMap(({ manifest }) =>
    unpublished
      .filter((name) => manifest.devDependencies?.[name])
      .map((name) => `${manifest.name} has ${name}`),
  )
  assert.deepEqual(found, [])
})
