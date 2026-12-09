import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateDonateSuccessMetadata,
  DonateSuccessPage,
} from '@pravahaone/next/views/donation'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateDonateSuccessMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  DonateSuccessPage({ config, params, searchParams })

export default Page
