import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  checkInMetadata,
  CheckInPage,
} from '@pravahaone/next/views/reservation'

/**
 * A ticket, rendered on every request: its status and its party change until
 * the day.
 */
export const dynamic = 'force-dynamic'

export const metadata = checkInMetadata

const Page = ({
  params,
  searchParams,
}: RouteArgs<{ code: string; locale: string }>) =>
  CheckInPage({ config, params, searchParams })

export default Page
