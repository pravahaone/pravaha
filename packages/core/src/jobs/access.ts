import type { PayloadRequest } from 'payload'

import {
  getAccessRegistry,
  RUN_JOBS_CAPABILITY,
  hasCapability,
} from '../access'
import { getCronSecret } from '../env'
import { isSecretEqual } from '../tokens'

/**
 * Returns whether the request may run the job queue: a holder of
 * `core.runJobs`, which only the superuser has, or a scheduler presenting
 * `CRON_SECRET` as a bearer token. Not any signed-in user: tasks make real,
 * billed calls.
 */
export const canRunJobs = ({ req }: { req: PayloadRequest }): boolean => {
  if (hasCapability(getAccessRegistry(req), req.user, RUN_JOBS_CAPABILITY))
    return true

  const secret = getCronSecret()
  if (!secret) return false

  return isSecretEqual(
    req.headers.get('authorization') ?? '',
    `Bearer ${secret}`,
  )
}
