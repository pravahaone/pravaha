import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateNewsletterConfirmMetadata,
  NewsletterConfirmPage,
} from '@pravahaone/next/views/newsletter'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateNewsletterConfirmMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  NewsletterConfirmPage({ config, params, searchParams })

export default Page
