import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateNewsletterUnsubscribeMetadata,
  NewsletterUnsubscribePage,
} from '@pravahaone/next/views/newsletter'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateNewsletterUnsubscribeMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  NewsletterUnsubscribePage({ config, params, searchParams })

export default Page
