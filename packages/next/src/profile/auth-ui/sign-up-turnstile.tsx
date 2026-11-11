'use client'

import { usePathname } from 'next/navigation'
import type { CaptchaRenderProps } from '@better-auth-ui/react/plugins/captcha'

import { Turnstile } from '@pravahaone/core/react'

/**
 * The captcha the library draws on its forms, drawn on sign-up only.
 *
 * The server guards `/sign-up/email` and nothing else: the adapter's staff
 * login view calls `/sign-in/email` and `/request-password-reset` and can
 * send no token, so guarding those would lock the panel out. A widget on
 * the other forms would be a challenge nothing checks, so everywhere but
 * sign-up this renders nothing and the form sends no header.
 */
export const SignUpTurnstile = ({
  setToken,
  clearToken,
  setReset,
}: CaptchaRenderProps) => {
  const pathname = usePathname()

  if (!pathname.endsWith('/sign-up')) return null

  return (
    <Turnstile
      onReady={(reset) => setReset(reset)}
      onToken={(token) => (token ? setToken(token) : clearToken())}
    />
  )
}
