import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  createPayloadRequest,
  executeAuthStrategies,
  getPayload,
  type Payload,
  type PayloadRequest,
} from 'payload'

import { getPravahaConfig } from '@pravahaone/core/plugin'
import { getAuth } from '@pravahaone/payload-profile/auth'

import configPromise from '@/payload.config'

/**
 * An AI agent (MCP) acts as the person who connected it, within what
 * `access.agents` in pravaha.config.ts lists: posts to draft, tags and
 * media to read. Driven through Payload's MCP endpoint with a token minted
 * as the Allow click mints it, a Better Auth session of the person's. The
 * whole OAuth exchange over HTTP is the end-to-end script's; this holds
 * what a token may do once issued.
 */

let payload: Payload
let n = 0
const made: (number | string)[] = []
const tokens: Record<string, string> = {}
const people: Record<string, { id: number | string }> = {}

const endpoint = (path: string, method: string) =>
  payload.config.endpoints.find(
    (each) => each.path === path && each.method === method,
  )!.handler

/** The site's address, as the config has it and the challenge names it. */
const siteUrl = () => payload.config.serverURL

/** A JSON-RPC call to `/api/mcp`, as an agent sends one. */
const call = async (
  token: null | string,
  method: string,
  params: object = {},
) => {
  const headers: Record<string, string> = {
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
    'mcp-protocol-version': '2025-06-18',
  }
  if (token) headers.authorization = `Bearer ${token}`
  const request = new Request(`${siteUrl()}/api/mcp`, {
    body: JSON.stringify({ id: ++n, jsonrpc: '2.0', method, params }),
    headers,
    method: 'POST',
  })
  const req = await createPayloadRequest({ payload, req: request as never })
  const response = await endpoint('/mcp', 'post')(req)
  // A JSON-RPC answer, or the OAuth challenge's JSON.
  const body = (await response.json()) as {
    result: unknown
  }
  return {
    body,
    challenge: response.headers.get('www-authenticate'),
    status: response.status,
  }
}

type Listed = { tools: { name: string }[] }

const tool = async (who: string, name: string, args: object) =>
  (await call(tokens[who]!, 'tools/call', { arguments: args, name })).body
    .result as { content: { text: string }[]; isError?: boolean } | undefined

const text = (result: Awaited<ReturnType<typeof tool>>) =>
  result?.content.map((each) => each.text).join('\n') ?? ''

const lexical = (words: string) => ({
  root: {
    children: [
      {
        children: [
          {
            detail: 0,
            format: 0,
            mode: 'normal',
            style: '',
            text: words,
            type: 'text',
            version: 1,
          },
        ],
        direction: null,
        format: '',
        indent: 0,
        textFormat: 0,
        textStyle: '',
        type: 'paragraph',
        version: 1,
      },
    ],
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})

const post = (title: string) => ({
  content: lexical(`About ${title}.`),
  slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}-${++n}`,
  title,
})

/** A person with roles, and the token their Allow click would give an agent. */
const person = async (key: string, roles: string[]) => {
  const user = await payload.create({
    collection: 'users',
    data: {
      email: `agents-${key}-${Date.now()}@example.com`,
      emailVerified: true,
      grants: roles.map((role) => ({ role })),
      name: `Agent test ${key}`,
    } as never,
    overrideAccess: true,
  })
  made.push(user.id)
  people[key] = user
  const req = await createPayloadRequest({
    payload,
    user: { ...user, collection: 'users' } as never,
  })
  // The plugin keeps its resolved options here, as its own endpoints read them.
  const { oauth } = (
    payload.config.plugins!.find(
      (plugin) => plugin.slug === '@payloadcms/plugin-mcp',
    ) as unknown as { sanitizedOptions: unknown }
  ).sanitizedOptions as {
    oauth: {
      issueToken: (args: {
        client: { name: string; redirectURI: string }
        req: PayloadRequest
      }) => Promise<{ accessToken: string }>
    }
  }
  tokens[key] = (
    await oauth.issueToken({
      client: { name: 'Test agent', redirectURI: 'http://localhost:9/cb' },
      req,
    })
  ).accessToken
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  await person('administrator', ['content:administrator'])
  await person('author', ['content:author'])
  await person('member', [])
})

afterAll(async () => {
  for (const id of made) {
    await payload.delete({ collection: 'users', id, overrideAccess: true })
  }
})

const storedPost = (id: number | string) =>
  payload.findByID({ collection: 'posts', depth: 0, id, overrideAccess: true })

describe('an agent signed in as its person', () => {
  it('is challenged without a token, as OAuth clients expect', async () => {
    const { challenge, status } = await call(null, 'tools/list')
    expect(status).toBe(401)
    expect(challenge).toContain(
      `resource_metadata="${siteUrl()}/api/mcp/oauth-protected-resource"`,
    )
  })

  it('is offered tools for the listed collections only, and no delete', async () => {
    const { body, status } = await call(tokens.administrator!, 'tools/list')
    expect(status).toBe(200)
    const names: string[] = (body.result as Listed).tools.map(
      (each: { name: string }) => each.name,
    )
    expect(names).toEqual(
      expect.arrayContaining(['createDocuments', 'updateDocument']),
    )
    expect(names).not.toContain('deleteDocuments')
    expect(names.some((name) => /Global/.test(name))).toBe(false)
    expect(text(await tool('administrator', 'getConfigInfo', {}))).toMatch(
      /Collections: media, posts, tags\nGlobals: none/,
    )
  })

  it('cannot reach what is not listed, however much its person may', async () => {
    for (const slug of ['pages', 'users', 'donations']) {
      expect(
        text(await tool('administrator', 'findDocuments', { slug })),
      ).toMatch(/not enabled/)
    }
    expect(
      text(
        await tool('administrator', 'createDocuments', {
          documents: [{ data: { name: 'Agent tag' } }],
          slug: 'tags',
        }),
      ),
    ).toMatch(/not enabled/)
  })

  it('refuses a person who cannot open the panel', async () => {
    // Payload's REST handler answers this 403.
    await expect(call(tokens.member!, 'tools/list')).rejects.toThrow(
      /not allowed/,
    )
  })

  it('drafts a post that names its person and says it came through MCP', async () => {
    const result = await tool('administrator', 'createDocuments', {
      documents: [{ data: post('Drafted by an agent') }],
      draft: true,
      slug: 'posts',
    })
    expect(result?.isError).toBeFalsy()
    const id = (
      result as unknown as { structuredContent: { docs: { id: string }[] } }
    ).structuredContent.docs[0]!.id
    const stored = (await storedPost(id)) as unknown as Record<string, unknown>
    expect(stored._status).toBe('draft')
    expect(stored.updatedVia).toBe('MCP')
    expect(stored.createdBy).toMatchObject({
      value: people.administrator!.id,
    })
  })

  it('cannot publish or unpublish by any path, though its person may', async () => {
    const live = await payload.create({
      collection: 'posts',
      data: { ...post('Live post'), _status: 'published' } as never,
      overrideAccess: true,
    })
    const draft = await payload.create({
      collection: 'posts',
      data: post('Draft post') as never,
      draft: true,
      overrideAccess: true,
    })
    const attempts: [string, object][] = [
      [
        'createDocuments',
        {
          documents: [{ data: post('Published by agent') }],
          draft: false,
          slug: 'posts',
        },
      ],
      [
        'createDocuments',
        {
          documents: [{ data: post('Published in every language') }],
          draft: true,
          publishAllLocales: true,
          slug: 'posts',
        },
      ],
      [
        'updateDocument',
        {
          data: { title: 'Live now' },
          draft: false,
          id: draft.id,
          slug: 'posts',
        },
      ],
      [
        'updateDocument',
        { data: { title: 'Live now' }, id: draft.id, slug: 'posts' },
      ],
      [
        'updateDocument',
        {
          data: {},
          draft: true,
          id: draft.id,
          publishAllLocales: true,
          slug: 'posts',
        },
      ],
      [
        'updateDocument',
        {
          data: {},
          draft: true,
          id: live.id,
          unpublishAllLocales: true,
          slug: 'posts',
        },
      ],
      [
        'updateDocument',
        {
          data: { title: 'Bulk' },
          slug: 'posts',
          where: { id: { equals: draft.id } },
        },
      ],
      ['duplicateDocument', { id: live.id, slug: 'posts' }],
    ]
    for (const [name, args] of attempts) {
      const result = await tool('administrator', name, args)
      expect(result?.isError, `${name} ${JSON.stringify(args)}`).toBe(true)
      expect(text(result), name).toMatch(/drafts only|not allowed|Invalid/)
    }
    const versions = await payload.findVersions({
      collection: 'posts',
      depth: 0,
      overrideAccess: true,
      where: { parent: { equals: draft.id } },
    })
    const restore = await tool('administrator', 'restoreVersion', {
      id: versions.docs[0]!.id,
      slug: 'posts',
    })
    expect(text(restore)).toMatch(/drafts only/)
    expect((await storedPost(live.id))._status).toBe('published')
    expect((await storedPost(draft.id))._status).toBe('draft')
    // A status in the data, with or without a draft save.
    expect(
      (
        await tool('administrator', 'updateDocument', {
          data: { _status: 'published' },
          draft: true,
          id: draft.id,
          slug: 'posts',
        })
      )?.isError,
    ).toBe(true)
    expect(
      (
        await tool('administrator', 'updateDocument', {
          data: { _status: 'published' },
          id: draft.id,
          slug: 'posts',
        })
      )?.isError,
    ).toBe(true)
    expect((await storedPost(draft.id))._status).toBe('draft')
  })

  it('holds past access: a site tool that overrides it still cannot publish or delete', async () => {
    const draft = await payload.create({
      collection: 'posts',
      data: post('Kept a draft') as never,
      draft: true,
      overrideAccess: true,
    })
    const req = await createPayloadRequest({
      payload,
      user: { ...people.administrator!, collection: 'users' } as never,
    })
    req.payloadAPI = 'MCP'
    await expect(
      payload.update({
        collection: 'posts',
        data: { _status: 'published' } as never,
        id: draft.id,
        overrideAccess: true,
        req,
      }),
    ).rejects.toThrow(/drafts only/)
    await expect(
      payload.delete({
        collection: 'posts',
        id: draft.id,
        overrideAccess: true,
        req,
      }),
    ).rejects.toThrow(/cannot delete/)
    expect((await storedPost(draft.id))._status).toBe('draft')
  })

  it('reads only what its person reads', async () => {
    const { totalDocs } = await payload.count({
      collection: 'posts',
      overrideAccess: false,
      user: { ...people.author!, collection: 'users' } as never,
    })
    expect(
      text(await tool('author', 'countDocuments', { slug: 'posts' })),
    ).toContain(`contains ${totalDocs} matching documents`)
    expect(
      text(await tool('author', 'findDocuments', { slug: 'users' })),
    ).toMatch(/not enabled/)
  })

  it('may publish and delete where the site lists it, still only as its person may', async () => {
    const { agents } = getPravahaConfig(payload).access
    agents.publish.push('posts')
    agents.delete.push('posts')
    try {
      const draft = await payload.create({
        collection: 'posts',
        data: post('Published by an agent') as never,
        draft: true,
        overrideAccess: true,
      })
      // Payload publishes a draft by its status, which its tools take.
      const publish = { _status: 'published', title: 'Published by an agent' }
      const byAuthor = await tool('author', 'updateDocument', {
        data: publish,
        id: draft.id,
        slug: 'posts',
      })
      expect(byAuthor?.isError).toBe(true)
      expect((await storedPost(draft.id))._status).toBe('draft')
      const byAdministrator = await tool('administrator', 'updateDocument', {
        data: publish,
        id: draft.id,
        slug: 'posts',
      })
      expect(byAdministrator?.isError, text(byAdministrator)).toBeFalsy()
      expect((await storedPost(draft.id))._status).toBe('published')
      const listed = (await call(tokens.administrator!, 'tools/list')).body
        .result as Listed
      const names = listed.tools.map((each) => each.name)
      expect(names).toContain('deleteDocuments')
      expect(
        (
          await tool('administrator', 'deleteDocuments', {
            id: draft.id,
            slug: 'posts',
          })
        )?.isError,
      ).toBeFalsy()
    } finally {
      agents.publish.splice(0)
      agents.delete.splice(0)
    }
  })

  it('works at /api/mcp alone, and ends with its session', async () => {
    for (const headers of [
      new Headers({ authorization: `Bearer ${tokens.author}` }),
      new Headers({ cookie: `better-auth.session_token=${tokens.author}` }),
    ]) {
      const { user } = await executeAuthStrategies({
        headers,
        payload,
      } as never)
      expect(user).toBeNull()
    }
    const context = await getAuth(payload).$context
    const sessions = await context.internalAdapter.listSessions(
      String(people.author!.id),
    )
    const session = sessions.find(
      (each) => each.userAgent === 'Test agent/MCP (agent)',
    )!
    expect(session).toBeDefined()
    expect((await call(tokens.author!, 'tools/list')).status).toBe(200)
    await context.internalAdapter.deleteSession(session.token)
    const after = await call(tokens.author!, 'tools/list')
    expect(after.status).toBe(401)
    expect(after.challenge).toMatch(/resource_metadata=/)
  })
})
