import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import {
  getServedRoutePaths,
  getStaticRoutePaths,
} from '../src/cli/routes-check'

const dirs: string[] = []
const routeTree = (paths: string[]) => {
  const dir = mkdtempSync(join(tmpdir(), 'routes-'))
  dirs.push(dir)
  for (const path of paths) mkdirSync(join(dir, path), { recursive: true })
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true })
})

describe('getStaticRoutePaths', () => {
  it('lists static segments, sees through route groups and names dynamic ones as /*', () => {
    const dir = routeTree([
      '[...slug]',
      'account/security',
      'store/products/[slug]',
      'locations/[slug]/vcard',
      '(marketing)/donation/donate',
      '_private/notes',
    ])
    expect(getStaticRoutePaths(dir)).toEqual([
      '/*',
      '/account',
      '/account/security',
      '/donation',
      '/donation/donate',
      '/locations',
      '/locations/*',
      '/locations/*/vcard',
      '/store',
      '/store/products',
      '/store/products/*',
    ])
  })
})

describe('getServedRoutePaths', () => {
  it('names the paths a page or route handler answers at, walking beneath dynamic segments', () => {
    const dir = routeTree([
      '[...slug]',
      'events',
      'events/[slug]',
      'locations/[slug]/vcard',
      '(marketing)/donation/donate',
      'store/products',
    ])
    for (const file of [
      'page.tsx',
      '[...slug]/page.tsx',
      'events/page.tsx',
      'events/[slug]/page.tsx',
      'locations/[slug]/vcard/route.ts',
      '(marketing)/donation/donate/page.tsx',
      'store/products/layout.tsx',
    ]) {
      writeFileSync(join(dir, file), '')
    }
    expect(getServedRoutePaths(dir)).toEqual([
      '/donation/donate',
      '/events',
      '/events/*',
      '/locations/*/vcard',
    ])
  })
})
