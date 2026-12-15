import config from '@payload-config'

import { generateLocaleParams } from '@pravahaone/next/views'

// The catalog, the product pages and the checkout share this one
// declaration of the locale segment; each page says whether it is static.
export const generateStaticParams = () => generateLocaleParams(config)

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
