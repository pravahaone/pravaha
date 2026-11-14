import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { PostLinkPage } from '@pravahaone/next/views/content'

const Page = ({ params }: RouteArgs<{ locale: string; slug?: string }>) =>
  PostLinkPage({ config, params })

export default Page
