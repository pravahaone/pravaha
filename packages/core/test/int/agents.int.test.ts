import { createHash, randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'

import config from '../../dev/agents.config'
import { GRANT_SUPERUSER_CONTEXT } from '../../src/users/users'

/**
 * The agent endpoint where no profile plugin keeps the accounts: the whole
 * OAuth exchange through the MCP plugin's own handlers, with Payload's own
 * login token for a person who signs in with a password.
 */

let payload: Payload
let user: { email: string; id: number | string }
const CALLBACK = 'http://localhost:8765/callback'

/** One of the plugin's endpoints, called as Payload's router would call it. */
const send = async (
  method: 'get' | 'post',
  path: string,
  init: {
    body?: string
    headers?: Record<string, string>
    signedIn?: boolean
  } = {},
) => {
  const handler = payload.config.endpoints.find(
    (each) => each.path === path.split('?')[0] && each.method === method,
  )!.handler
  const request = new Request(`http://localhost:3000/api${path}`, {
    body: init.body,
    headers: init.headers,
    method: method.toUpperCase(),
  })
  const req = await createPayloadRequest({
    payload,
    req: request as never,
    ...(init.signedIn
      ? { user: { ...user, collection: 'users' } as never }
      : {}),
  })
  return handler(req)
}

beforeAll(async () => {
  payload = await getPayload({ config })
  user = (await payload.create({
    collection: 'users',
    context: { [GRANT_SUPERUSER_CONTEXT]: true },
    data: {
      email: `agent-${Date.now()}@example.com`,
      grants: [{ role: 'core:superuser' }],
      password: 'agent-password-1A',
    } as never,
    overrideAccess: true,
  })) as unknown as typeof user
})

afterAll(async () => {
  await payload.delete({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
  })
  await payload.db.destroy?.()
})

describe('an agent on a site without the profile plugin', () => {
  it('signs in with a Payload login token and reaches what is listed', async () => {
    const registered = await (
      await send('post', '/mcp/oauth/register', {
        body: JSON.stringify({
          client_name: 'Test agent',
          redirect_uris: [CALLBACK],
        }),
        headers: { 'content-type': 'application/json' },
      })
    ).json()
    const verifier = randomBytes(32).toString('base64url')
    const authorize = await send(
      'get',
      `/mcp/oauth/authorize?${new URLSearchParams({
        client_id: registered.client_id,
        code_challenge: createHash('sha256')
          .update(verifier)
          .digest('base64url'),
        code_challenge_method: 'S256',
        redirect_uri: CALLBACK,
        response_type: 'code',
      })}`,
      { signedIn: true },
    )
    const consent = new URL(
      authorize.headers.get('location')!,
      'http://x',
    ).searchParams.get('consent')
    expect(consent).toBeTruthy()
    const allowed = await send('post', '/mcp/oauth/authorize', {
      body: new URLSearchParams({
        consent: consent!,
        decision: 'allow',
      }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      signedIn: true,
    })
    const code = new URL(allowed.headers.get('location')!).searchParams.get(
      'code',
    )!
    const tokens = await (
      await send('post', '/mcp/oauth/token', {
        body: new URLSearchParams({
          client_id: registered.client_id,
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
        }).toString(),
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
      })
    ).json()
    expect(tokens.access_token).toBeTruthy()
    // Payload's login token comes with a refresh token, unlike a Better Auth session.
    expect(tokens.refresh_token).toBeTruthy()
    const listed = await (
      await send('post', '/mcp', {
        body: JSON.stringify({
          id: 1,
          jsonrpc: '2.0',
          method: 'tools/call',
          params: { arguments: {}, name: 'getConfigInfo' },
        }),
        headers: {
          accept: 'application/json, text/event-stream',
          authorization: `Bearer ${tokens.access_token}`,
          'content-type': 'application/json',
          'mcp-protocol-version': '2025-06-18',
        },
      })
    ).json()
    expect(listed.result.content[0].text).toMatch(
      /Collections: media\nGlobals: none/,
    )
  })
})
