import type { Page } from '@pravahaone/payload-content/types'

import {
  NO_RENDERERS,
  type HeroRenderer,
  type RendererRegistry,
} from '../renderers'
import { HighImpactHero } from './high-impact'
import { LowImpactHero } from './low-impact'
import { MediumImpactHero } from './medium-impact'

/** The module's own heroes, by the hero field's type. */
export const DEFAULT_HEROS: Readonly<Record<string, HeroRenderer>> = {
  highImpact: HighImpactHero,
  lowImpact: LowImpactHero,
  mediumImpact: MediumImpactHero,
}

/**
 * A page's hero, drawn by the renderer the site's registry names for its
 * type, else by the module's own. A type nothing draws, and `none`, draw
 * nothing.
 */
export function RenderHero({
  registry = NO_RENDERERS,
  ...props
}: Page['hero'] & {
  /** The page this is the hero of, handed on to the renderer. */
  page?: Page
  /** The site's renderers, from `defineRenderers`. */
  registry?: RendererRegistry
}) {
  const { type } = props || {}

  if (!type || type === 'none') return null

  const HeroToRender = registry.heros[type] ?? DEFAULT_HEROS[type]

  if (!HeroToRender) return null

  return <HeroToRender {...props} />
}
