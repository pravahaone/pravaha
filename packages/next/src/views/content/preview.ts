import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'

import type { CollectionSlug } from 'payload'
import { getSafeRedirect } from 'payload/shared'

import { isSecretEqual } from '@pravahaone/core/tokens'
import { getContentOptions } from '@pravahaone/payload-content'

import type { ConfigArg } from '../shared/args'
import { loadPayload } from '../shared/site'

const createForbiddenResponse = () =>
  new Response('You are not allowed to preview this page', { status: 403 })

/**
 * Returns the `GET` the panel's preview links open: with the secret the
 * content module was given, a relative `path`, and a reader who works on
 * the collection's drafts, it turns draft mode on and goes to the path. Who
 * works on them is the operation declared for it, as the request's own
 * permissions hold it: `readVersions` where the collection keeps drafts,
 * `update` where it keeps none.
 */
export const createPreviewEnterRoute =
  (config: ConfigArg) =>
  async (request: Request): Promise<Response> => {
    const payload = await loadPayload(config)
    const query = new URL(request.url).searchParams
    const path = query.get('path')
    const collection = query.get('collection') as CollectionSlug | null
    const slug = query.get('slug')

    const { secret } = getContentOptions(payload.config).preview
    if (!secret || !isSecretEqual(query.get('previewSecret') ?? '', secret))
      return createForbiddenResponse()
    if (!path || !collection || !slug)
      return new Response('Insufficient search params', { status: 404 })
    // Payload's own rule: `//host` and `/\host` are not this site's.
    const target = getSafeRedirect({ fallbackTo: '', redirectTo: path })
    if (!target)
      return new Response(
        'This endpoint can only be used for relative previews',
        { status: 500 },
      )

    let auth: Awaited<ReturnType<typeof payload.auth>>
    try {
      auth = await payload.auth({ headers: request.headers })
    } catch (error) {
      payload.logger.error(
        { err: error },
        'Error verifying token for live preview',
      )
      return createForbiddenResponse()
    }

    const draft = await draftMode()
    const drafts = Boolean(
      payload.collections[collection]?.config.versions?.drafts,
    )
    const may = auth.permissions.collections?.[collection]
    if (!auth.user || (drafts ? may?.readVersions : may?.update) !== true) {
      draft.disable()
      return createForbiddenResponse()
    }

    draft.enable()
    redirect(target)
  }

/** Turns draft mode off again: the exit route's `GET`. */
export const handlePreviewExit = async (): Promise<Response> => {
  ;(await draftMode()).disable()
  return new Response('Draft mode is disabled')
}
