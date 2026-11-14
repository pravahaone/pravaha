import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  DonationVerifyPage,
  generateDonationVerifyMetadata,
} from '@pravahaone/next/views/donation'

type Args = RouteArgs<{ code: string; locale: string }>

export const generateMetadata = ({ params }: Args) =>
  generateDonationVerifyMetadata({ config, params })

const Page = ({ params }: Args) => DonationVerifyPage({ config, params })

export default Page
