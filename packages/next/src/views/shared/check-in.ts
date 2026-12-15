import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'

import { APIError, createPayloadRequest, type PayloadRequest } from 'payload'

import { buildSignInPath } from '@pravahaone/payload-profile/lib'

import type { ConfigArg } from './args'
import { loadPayload } from './site'

/**
 * Returns a desk's request, as the signed-in person or as no one: the app's
 * route guard sends a visitor with no session to sign in first, except one
 * following a ticket link.
 */
export const createCheckInRequest = async (
  config: ConfigArg,
  locale: string,
): Promise<PayloadRequest> => {
  const payload = await loadPayload(config)
  const { user } = await payload.auth({ headers: await headers() })
  return createPayloadRequest({ locale, payload, user: user ?? undefined })
}

/**
 * Answers a read a desk refused, as a page does: made as no one (a lapsed
 * session, a ticket link with the wrong key), the visitor signs in and
 * comes back to `here`; anyone else gets a 404, which tells nothing.
 */
export const handleCheckInRefusal = async <T>(
  read: Promise<T>,
  { here, req }: { here: string; req: PayloadRequest },
): Promise<T> => {
  try {
    return await read
  } catch (error) {
    if (
      error instanceof APIError &&
      (error.status === 403 || error.status === 404)
    ) {
      if (!req.user) redirect(buildSignInPath(String(req.locale), here))
      notFound()
    }
    throw error
  }
}
