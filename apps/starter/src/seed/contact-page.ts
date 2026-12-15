import type { Form } from '@/payload-types'
import type { RequiredDataFromCollectionSlug } from 'payload'

import type { Markdown } from './markdown'

type ContactArgs = {
  contactForm: Form
  /** The reader that turns the page's Markdown into rich text. */
  markdown: Markdown
}

export const buildContactPage: (
  args: ContactArgs,
) => RequiredDataFromCollectionSlug<'pages'> = ({ contactForm, markdown }) => ({
  slug: 'contact',
  _status: 'published',
  hero: {
    type: 'none',
  },
  layout: [
    {
      blockType: 'formBlock',
      enableIntro: true,
      form: contactForm,
      introContent: markdown('### Example contact form:'),
    },
  ],
  title: 'Contact',
})
