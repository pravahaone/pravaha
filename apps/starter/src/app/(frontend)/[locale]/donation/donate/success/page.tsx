import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateDonateSuccessMetadata,
  DonateSuccessPage,
} from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateDonateSuccessMetadata({ config, params })

const Page = ({ params }: RouteArgs) => DonateSuccessPage({ config, params })

export default Page
