import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

import { PACKED } from '../src/files'

/**
 * The endpoint list the scaffold copies into every new site
 * (`access-endpoints.json`) says who may call each endpoint. Its line for
 * cancel-account-deletion says what the handler asks for.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const KEY = 'collections.users POST /cancel-account-deletion'

describe('who may cancel an account deletion', () => {
  it('is written in the endpoint list as the handler checks it', async () => {
    const list = JSON.parse(
      readFileSync(join(root, 'apps/starter/access-endpoints.json'), 'utf8'),
    ) as Record<string, string>
    // Control: the line exists, and the scaffold copies the file.
    expect(list[KEY], 'the line in access-endpoints.json').toBeDefined()
    expect(PACKED['access-endpoints.json']).toBeDefined()
    const word = list[KEY]!.split(' ')[0]

    // The handler as the registry ships it, where the reference app
    // installs it. By its file's path: the package exports no entry for it.
    const handlerFile = pathToFileURL(
      join(
        root,
        'apps/starter/node_modules/@pravahaone/payload-profile',
        'dist/users/endpoints/cancel-account-deletion.js',
      ),
    ).href
    const { cancelAccountDeletionEndpoint } = (await import(
      /* @vite-ignore */ handlerFile
    )) as {
      cancelAccountDeletionEndpoint: {
        handler: (req: never) => Promise<Response> | Response
      }
    }
    // A visitor with no session, holding a token in the body as the list
    // says it may.
    const req = {
      json: async () => ({ token: 'a-token-from-a-mail' }),
      payload: {},
      user: null,
    }
    const answer = await Promise.resolve(
      cancelAccountDeletionEndpoint.handler(req as never),
    ).then(
      (response: Response) => ({ status: response.status }),
      (error: { status?: number }) => ({ status: error.status }),
    )
    // Control: the handler answered.
    expect(answer.status, 'handler status').toBeTypeOf('number')
    const handlerWants = answer.status === 401 ? 'signed-in' : 'token'
    expect
      .soft(
        word,
        `list says "${list[KEY]}"; the handler answered a visitor with a token ${answer.status}`,
      )
      .toBe(handlerWants)
  })
})
