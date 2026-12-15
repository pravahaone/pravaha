import type { RequiredDataFromCollectionSlug } from 'payload'

import type { Markdown } from './markdown'

type ContactFormArgs = {
  siteName: string
  /**
   * The site's contact address, the confirmation's sender; unset, the site's
   * default sender.
   */
  contactEmail?: string
  /** The reader that turns the form's Markdown into rich text. */
  markdown: Markdown
}

export const buildContactForm: (
  args: ContactFormArgs,
) => RequiredDataFromCollectionSlug<'forms'> = ({
  siteName,
  contactEmail,
  markdown,
}) => ({
  confirmationMessage: markdown(
    '## The contact form has been submitted successfully.',
  ),
  confirmationType: 'message',
  createdAt: '2023-01-12T21:47:41.374Z',
  emails: [
    {
      ...(contactEmail
        ? { emailFrom: `"${siteName}" \u003C${contactEmail}\u003E` }
        : {}),
      emailTo: '{{email}}',
      message: markdown(
        'Your contact form submission was successfully received.',
      ),
      subject: 'You have received a new message.',
    },
  ],
  fields: [
    {
      name: 'full-name',
      blockName: 'full-name',
      blockType: 'text',
      label: 'Full Name',
      required: true,
      width: 100,
    },
    {
      name: 'email',
      blockName: 'email',
      blockType: 'email',
      label: 'Email',
      required: true,
      width: 100,
    },
    {
      name: 'phone',
      blockName: 'phone',
      blockType: 'number',
      label: 'Phone',
      required: false,
      width: 100,
    },
    {
      name: 'message',
      blockName: 'message',
      blockType: 'textarea',
      label: 'Message',
      required: true,
      width: 100,
    },
  ],
  redirect: undefined,
  submitButtonLabel: 'Submit',
  title: 'Contact Form',
  updatedAt: '2023-01-12T21:47:41.374Z',
})
