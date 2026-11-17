// A published package takes `payload` and Payload's own `@payloadcms/*`
// packages as peers, the site's copies, never as dependencies: Payload
// releases them together at one version and `payload` refuses to boot when
// they differ, so a package pinning one would install a second copy beside
// the site's, one release apart. Each is a `catalog:peers` peer and, for
// the workspace's own build, a `catalog:payload` dev dependency. A site
// (the platform, the scaffolder) lists them as it likes.
//
// A plugin requires nothing of the platform: it names
// no `@pravahaone/core`, and its oxlint config keeps the import refused
// (`pravahaModule()`, never `onThePlatform`, which is core's own).
//
// Usage: node tools/scripts/check-payload-peers.mjs   (exit 1 on findings)

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { packageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const isPayloads = (name) =>
  name === 'payload' || name.startsWith('@payloadcms/')
// The sites: the platform and the scaffolder list Payload's packages as
// they like. A plugin is held to the rule whether or not it is `private`,
// since one not yet graduated is private too.
const EXEMPT = new Set([
  '@pravahaone/core',
  '@pravahaone/create',
  '@pravahaone/theme',
  '@pravahaone/ui',
])

const findings = []
let checked = 0
for (const dir of packageDirs(ROOT)) {
  const file = join(dir, 'package.json')
  if (!existsSync(file)) continue
  let manifest
  try {
    manifest = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    // A manifest that cannot be read is a finding with its path, not a stack trace.
    findings.push(`${dir}/package.json: ${error.message}`)
    continue
  }
  if (EXEMPT.has(manifest.name)) continue
  checked += 1
  for (const name of Object.keys(manifest.dependencies ?? {})) {
    if (isPayloads(name)) {
      findings.push(`${manifest.name}: ${name} is a dependency, not a peer`)
    }
  }
  if (manifest.name.startsWith('@pravahaone/payload-')) {
    const needsCore = [
      manifest.dependencies,
      manifest.peerDependencies,
      manifest.devDependencies,
    ].some((deps) => deps?.['@pravahaone/core'])
    if (needsCore) {
      findings.push(
        `${manifest.name}: depends on @pravahaone/core, which a plugin does not`,
      )
    }
    const lint = readFileSync(join(dir, 'oxlint.config.ts'), 'utf8')
    if (lint.includes('onThePlatform')) {
      findings.push(
        `${manifest.name}: its oxlint config lets src import the platform; \`onThePlatform\` is core's`,
      )
    }
  }
  for (const [name, range] of Object.entries(manifest.peerDependencies ?? {})) {
    if (isPayloads(name) && range !== 'catalog:peers') {
      findings.push(
        `${manifest.name}: peer ${name} is ${range}, not catalog:peers`,
      )
    }
  }
}

for (const finding of findings) console.log(`check-payload-peers: ${finding}`)
console.log(
  `check-payload-peers: ${checked} packages, ${findings.length} finding(s)`,
)
process.exit(findings.length > 0 ? 1 : 0)
