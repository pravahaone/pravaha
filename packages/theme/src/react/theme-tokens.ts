'use client'

import { useEffect, useState } from 'react'

/**
 * The theme as concrete values, for what cannot read the site's CSS: a
 * payment form or a challenge drawn in another origin's iframe takes colors
 * and lengths as strings, once, and knows nothing of custom properties.
 */
export type ThemeTokens = {
  accent: string
  accentInk: string
  border: string
  danger: string
  fontFamily: string
  ink: string
  inkMuted: string
  /** In pixels: an iframe's `rem` is its own. */
  radius: string
  surface: string
  surfaceRaised: string
}

const PROPERTIES: Record<
  Exclude<keyof ThemeTokens, 'fontFamily' | 'radius'>,
  string
> = {
  accent: '--brand',
  accentInk: '--brand-ink',
  border: '--rule-strong',
  danger: '--destructive',
  ink: '--ink',
  inkMuted: '--ink-muted',
  surface: '--surface',
  surfaceRaised: '--surface-raised',
}

/**
 * Returns any CSS color as `#rrggbb`, or `#000000` for one the canvas cannot
 * give as hex. The tokens are OKLCH, which a third party's parser may not
 * read; a canvas converts whatever the browser understands to sRGB, with no
 * color library shipped to do it.
 */
const toHex = (context: CanvasRenderingContext2D, color: string): string => {
  context.fillStyle = '#000000'
  context.fillStyle = color
  const value = context.fillStyle
  return typeof value === 'string' && value.startsWith('#') ? value : '#000000'
}

const toPixels = (length: string, rootFontSize: number): string => {
  const value = Number.parseFloat(length)
  if (Number.isNaN(value)) return '8px'
  return length.trim().endsWith('rem')
    ? `${value * rootFontSize}px`
    : `${value}px`
}

/**
 * Returns the theme's values as they stand on the page now, or null on the
 * server or where the browser gives no 2D canvas.
 */
export const readThemeTokens = (): null | ThemeTokens => {
  if (typeof document === 'undefined') return null
  const root = document.documentElement
  const style = getComputedStyle(root)
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  const colors = Object.fromEntries(
    Object.entries(PROPERTIES).map(([token, property]) => [
      token,
      toHex(context, style.getPropertyValue(property).trim()),
    ]),
  ) as Omit<ThemeTokens, 'fontFamily' | 'radius'>
  return {
    ...colors,
    fontFamily:
      getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif',
    radius: toPixels(
      style.getPropertyValue('--radius'),
      Number.parseFloat(style.fontSize) || 16,
    ),
  }
}

/**
 * Returns the theme's values, read again whenever the page's scheme,
 * palette or identity changes: each is an attribute or a class on the root
 * element, or, while the scheme follows the system, the system's own
 * scheme, so those are what is watched.
 */
export const useThemeTokens = (): null | ThemeTokens => {
  const [tokens, setTokens] = useState<null | ThemeTokens>(null)
  useEffect(() => {
    // The same values are the same object: what takes them re-draws on a
    // new one, and most attribute changes on the root change no token.
    const syncThemeTokens = () => {
      const next = readThemeTokens()
      setTokens((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      )
    }
    syncThemeTokens()
    const observer = new MutationObserver(syncThemeTokens)
    observer.observe(document.documentElement, { attributes: true })
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    system.addEventListener('change', syncThemeTokens)
    return () => {
      observer.disconnect()
      system.removeEventListener('change', syncThemeTokens)
    }
  }, [])
  return tokens
}
