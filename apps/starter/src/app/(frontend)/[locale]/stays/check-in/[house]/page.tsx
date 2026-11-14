import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { staffMetadata, HouseDayPage } from '@pravahaone/next/views/reservation'

/**
 * A house's check-in desk, rendered on every request: guests arrive and
 * leave all day.
 */
export const dynamic = 'force-dynamic'

export const metadata = staffMetadata

const Page = ({
  params,
  searchParams,
}: RouteArgs<{ house: string; locale: string }>) =>
  HouseDayPage({ config, params, searchParams })

export default Page
