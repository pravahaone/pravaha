'use client'

import { useTranslations } from 'next-intl'

import { DirectionsLink } from '@pravahaone/core/react'

/**
 * The directions link with its text in the visitor's language. A client
 * component, because rich text is rendered from server and client trees
 * alike and only the client tree is sure to have the messages in context.
 */
export function Directions(props: {
  appleUrl?: string
  googleUrl?: string
  openStreetMapUrl?: string
}) {
  const t = useTranslations('location')

  return <DirectionsLink {...props} label={t('directions')} />
}
