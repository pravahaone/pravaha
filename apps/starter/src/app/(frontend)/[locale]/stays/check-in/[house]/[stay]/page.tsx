import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  staffMetadata,
  HouseStayPage,
} from '@pravahaone/next/views/reservation'

/**
 * A stay, rendered on every request: it is checked in, paid and checked out
 * from here.
 */
export const dynamic = 'force-dynamic'

export const metadata = staffMetadata

const Page = ({
  params,
}: RouteArgs<{ house: string; locale: string; stay: string }>) =>
  HouseStayPage({ config, params })

export default Page
