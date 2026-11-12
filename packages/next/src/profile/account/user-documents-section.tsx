'use client'

import { useTranslations } from 'next-intl'

import {
  useCurrentUser,
  useDocuments,
} from '@pravahaone/payload-profile/client/react'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'

/**
 * Files staff uploaded for this member to download, from `user-documents`;
 * nothing when there are none, as most accounts never have any. The link is
 * `doc.url` as it is: Payload serves an upload through its file route, which
 * checks the collection's `access.read`, so it opens only for the owner or
 * staff, whoever else has seen the URL.
 */
export const UserDocumentsSection = () => {
  const t = useTranslations('profile.documents')
  const { user } = useCurrentUser()
  // Scoped to the signed-in member on the client as well as the server:
  // staff can read every document, and this page is personal. A failed read
  // renders nothing, as an empty list does: most accounts have nothing here.
  const { data: documents } = useDocuments(user?.id)

  if (!documents || documents.length === 0) return null

  return (
    <SettingsCard title={t('title')} description={t('description')}>
      <ul className="flex flex-col gap-3">
        {documents.map((doc) => (
          <li className="flex flex-col gap-0.5 text-sm" key={doc.id}>
            {doc.url ? (
              <a className="font-medium underline" href={doc.url}>
                {doc.title}
              </a>
            ) : (
              <span className="font-medium">{doc.title}</span>
            )}
            {doc.description ? (
              <span className="opacity-70">{doc.description}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </SettingsCard>
  )
}
