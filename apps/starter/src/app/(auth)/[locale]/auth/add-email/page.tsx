import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AddEmailPage,
  generateAddEmailMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAddEmailMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AddEmailPage({ config, params, searchParams })

export default Page
