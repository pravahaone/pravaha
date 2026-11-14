import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateGuestOrderMetadata,
  GuestOrderPage,
} from '@pravahaone/next/views/store'

type Args = RouteArgs<{ id: string; locale: string }>

export const generateMetadata = ({ params }: Args) =>
  generateGuestOrderMetadata({ config, params })

const Page = ({ params, searchParams }: Args) =>
  GuestOrderPage({ config, params, searchParams })

export default Page
