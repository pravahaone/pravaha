import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The kit's stylesheet names the build of each plugin for Tailwind to scan,
 * one by one, since Tailwind follows no pattern into `node_modules`. A
 * plugin it does not name loses its classes on every page with no error,
 * so the list is held to the plugins core installs.
 */

const root = fileURLToPath(new URL('../../../', import.meta.url))
const read = (path: string) => readFileSync(`${root}${path}`, 'utf8')

describe("the stylesheet's sources", () => {
  it('name the build of every plugin core installs, and no other', () => {
    const named = [
      ...read('packages/ui/src/styles/globals.css').matchAll(
        /^@source '\.\.\/\.\.\/\.\.\/core\/node_modules\/(@pravahaone\/payload-[a-z-]+)\/dist';$/gm,
      ),
    ].map((match) => match[1])
    const manifest = JSON.parse(read('packages/core/package.json')) as {
      dependencies: Record<string, string>
    }
    const installed = Object.keys(manifest.dependencies).filter((name) =>
      name.startsWith('@pravahaone/payload-'),
    )

    expect(installed.length).toBeGreaterThan(0)
    expect([...named].sort()).toEqual([...installed].sort())
  })

  it('name folders that are there, since Tailwind says nothing of one that is not', () => {
    const missing = Object.keys(
      (
        JSON.parse(read('packages/core/package.json')) as {
          dependencies: Record<string, string>
        }
      ).dependencies,
    )
      .filter((name) => name.startsWith('@pravahaone/payload-'))
      .filter(
        (name) => !existsSync(`${root}packages/core/node_modules/${name}/dist`),
      )

    expect(missing).toEqual([])
  })
})
