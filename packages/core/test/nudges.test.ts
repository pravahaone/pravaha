import { describe, expect, it, vi } from 'vitest'

import type { Config, Payload } from 'payload'

import { defineConfig } from '../src/config'
import { adminNudgesFor, registerAdminNudges } from '../src/plugin/nudges'
import { createRegistry } from '../src/plugin/registry'

const build = () => {
  const config = {} as Config
  createRegistry(
    config,
    defineConfig({
      site: {
        defaultLocale: 'en',
        timeZone: 'UTC',
        locales: [{ code: 'en', label: 'English' }],
      },
    }),
  )
  return config
}

/** The context a source is asked with, around `config`. */
const asked = (config: Config, user: { id: string }) => {
  const error = vi.fn()
  return {
    context: {
      i18n: {} as never,
      payload: { config, logger: { error } } as unknown as Payload,
      user: user as never,
    },
    error,
  }
}

describe('admin nudges', () => {
  it('asks only the sources for this person, names each nudge by its source, and leaves out one that fails', async () => {
    const config = build()
    registerAdminNudges(config, 'legal', {
      for: ({ user }) => (user as unknown as { id: string }).id === 'keeper',
      nudges: async () => [
        { id: 'publish-terms', kind: 'step', title: 'Publish the terms' },
      ],
    })
    registerAdminNudges(config, 'broken', {
      for: () => true,
      nudges: async () => {
        throw new Error('no table yet')
      },
    })
    registerAdminNudges(config, 'roles', {
      for: () => true,
      nudges: async () => [
        { done: true, id: 'grant', kind: 'step', title: 'Grant a role' },
      ],
    })

    const keeper = asked(config, { id: 'keeper' })
    expect(await adminNudgesFor(keeper.context)).toEqual([
      { id: 'legal.publish-terms', kind: 'step', title: 'Publish the terms' },
      { done: true, id: 'roles.grant', kind: 'step', title: 'Grant a role' },
    ])
    expect(keeper.error).toHaveBeenCalledOnce()

    const other = asked(config, { id: 'other' })
    expect((await adminNudgesFor(other.context)).map(({ id }) => id)).toEqual([
      'roles.grant',
    ])
  })
})
