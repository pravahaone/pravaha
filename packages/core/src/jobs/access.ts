import type { PayloadRequest } from 'payload'

import { accessOf, RUN_JOBS_CAPABILITY, userCan } from '../access'
import { cronSecret } from '../env'
import { safeEqual } from '../tokens'

/**
 * Who may run the job queue: `core.runJobs`, which no role carries, or a
 * scheduler presenting `CRON_SECRET` as a bearer token. Not any signed-in
 * user: tasks make real, billed calls.
 */
export const runJobsAccess = ({ req }: { req: PayloadRequest }): boolean => {
  if (userCan(accessOf(req), req.user, RUN_JOBS_CAPABILITY)) return true

  const secret = cronSecret()
  if (!secret) return false

  return safeEqual(req.headers.get('authorization') ?? '', `Bearer ${secret}`)
}
