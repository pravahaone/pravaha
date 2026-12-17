'use client'

import { useEffect } from 'react'

import { RELEASE_FORM_HOLD } from './hold-forms-without-method'

/**
 * Ends the layout's hold on forms that name neither `method` nor `action`
 * once React has hydrated the page, so a site's own plain form is the
 * browser's to send again.
 */
export const ReleaseFormHold = () => {
  useEffect(() => {
    document.dispatchEvent(new Event(RELEASE_FORM_HOLD))
  }, [])
  return null
}
