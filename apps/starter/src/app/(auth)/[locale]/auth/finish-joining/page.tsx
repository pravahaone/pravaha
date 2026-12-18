import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  FinishJoiningPage,
  generateFinishJoiningMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateFinishJoiningMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  FinishJoiningPage({ config, params, searchParams })

export default Page
