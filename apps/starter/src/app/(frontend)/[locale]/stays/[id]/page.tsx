import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateVisitorStayMetadata,
  VisitorStayPage,
} from '@pravahaone/next/views/reservation'

type Args = RouteArgs<{ id: string; locale: string }>

export const generateMetadata = ({ params }: Args) =>
  generateVisitorStayMetadata({ config, params })

const Page = ({ params, searchParams }: Args) =>
  VisitorStayPage({ config, params, searchParams })

export default Page
