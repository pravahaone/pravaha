import { describe, expect, it } from 'vitest'

import type { CollectionConfig, Config } from 'payload'

import { restrictAgentWrites, addUpdatedViaField } from '../src/plugin/agents'

const collections = (): CollectionConfig[] => [
  { slug: 'posts', fields: [], versions: { drafts: true } },
  { slug: 'notes', fields: [], versions: { drafts: true } },
  { slug: 'tags', fields: [] },
]

const guarded = (agents: {
  delete?: string[]
  publish?: string[]
  write?: string[]
}) => {
  const config = { collections: collections() } as Config
  restrictAgentWrites(config, {
    delete: agents.delete ?? [],
    publish: agents.publish ?? [],
    read: [],
    write: agents.write ?? ['posts', 'notes', 'tags'],
  })
  return (
    slug: string,
    operation: string,
    args: Record<string, unknown> = {},
    payloadAPI = 'MCP',
  ) => {
    const hook = config.collections!.find(
      (collection) => collection.slug === slug,
    )!.hooks!.beforeOperation![0]!
    return () =>
      hook({ args, operation, req: { payloadAPI } } as never) as unknown
  }
}

describe('the guard on what an agent saves and deletes', () => {
  const run = guarded({})

  it('lets an agent save a plain draft', () => {
    expect(run('posts', 'create', { draft: true })).not.toThrow()
    expect(run('posts', 'update', { draft: true, data: {} })).not.toThrow()
    expect(run('posts', 'restoreVersion', { draft: true })).not.toThrow()
  })

  it('refuses every way to publish or unpublish', () => {
    for (const [operation, args] of [
      ['create', { draft: false }],
      ['create', {}],
      ['update', { draft: false }],
      ['update', { draft: true, publishAllLocales: true }],
      ['update', { draft: true, unpublishAllLocales: true }],
      ['update', { data: { _status: 'published' }, draft: true }],
      ['update', { data: { _status: 'published' } }],
      ['restoreVersion', {}],
    ] as const) {
      expect(run('posts', operation, args), JSON.stringify(args)).toThrow(
        /drafts only/,
      )
    }
  })

  it('refuses a delete, and lets a collection without drafts save', () => {
    expect(run('posts', 'delete')).toThrow(/cannot delete in posts/)
    expect(run('tags', 'delete')).toThrow(/cannot delete in tags/)
    expect(run('tags', 'create', {})).not.toThrow()
  })

  it('leaves the panel, the site and the server alone', () => {
    for (const api of ['REST', 'GraphQL', 'local']) {
      expect(run('posts', 'update', { draft: false }, api)).not.toThrow()
      expect(run('posts', 'delete', {}, api)).not.toThrow()
    }
  })

  it('leaves a collection the agent does not reach to deny-by-default access', () => {
    const config = { collections: collections() } as Config
    restrictAgentWrites(config, {
      delete: [],
      publish: [],
      read: ['tags'],
      write: ['posts'],
    })
    const [, notes, tags] = config.collections!
    expect(notes!.hooks).toBeUndefined()
    expect(tags!.hooks!.beforeOperation).toHaveLength(1)
  })

  it('lifts the refusal where the site lists the collection, and only there', () => {
    const listed = guarded({ delete: ['notes'], publish: ['notes'] })
    expect(listed('notes', 'update', { draft: false })).not.toThrow()
    expect(
      listed('notes', 'update', { draft: true, publishAllLocales: true }),
    ).not.toThrow()
    expect(listed('notes', 'delete')).not.toThrow()
    expect(listed('posts', 'update', { draft: false })).toThrow(/drafts only/)
    expect(listed('posts', 'delete')).toThrow(/cannot delete/)
  })
})

describe('updatedVia', () => {
  it('records the API of each save on the collections an agent writes', () => {
    const config = { collections: collections() } as Config
    addUpdatedViaField(config, {
      delete: [],
      publish: [],
      read: ['tags'],
      write: ['posts'],
    })
    const [posts, notes, tags] = config.collections!
    expect(notes!.fields).toEqual([])
    expect(tags!.fields).toEqual([])
    const field = posts!.fields[0] as {
      hooks: { beforeChange: ((args: never) => unknown)[] }
      name: string
    }
    expect(field.name).toBe('updatedVia')
    expect(
      field.hooks.beforeChange[0]!({ req: { payloadAPI: 'MCP' } } as never),
    ).toBe('MCP')
  })
})
