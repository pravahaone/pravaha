import { defineRenderers } from '@pravahaone/next/content'
import { LocationHeaderBlock } from '@pravahaone/next/location'
import { NewsletterSignupBlock } from '@pravahaone/next/subscription'

import { AddressBlockComponent } from '@/blocks/address-block/address-block-component'

/**
 * This site's block renderers, by block slug: its own address block (added
 * in `payload.config.ts`), the location module's header block and the
 * newsletter's signup form.
 * Every route that renders content hands this registry to `RenderBlocks`,
 * `RenderHero`, `RichText` and `SiteFooter`; a block not named here renders
 * as the content module renders it.
 */
export const sections = defineRenderers({
  blocks: {
    address: AddressBlockComponent,
    locationHeader: LocationHeaderBlock,
    newsletterSignup: { component: NewsletterSignupBlock, payload: true },
  },
})
