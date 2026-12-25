/**
 * The subscription module's sections: the subscriber pages, the preference
 * center and the signup form, on the subscription plugin's `client/react`
 * entry. `NewsletterSignup` is server-rendered and reads through the
 * plugin's `server` entry.
 *
 * @packageDocumentation
 */
export { ConfirmClient } from './confirm-client'
export { NewsletterPreferencesSection } from './newsletter-preferences-section'
export { NotificationsClient } from './notifications-client'
export { NewsletterSignup, NewsletterSignupBlock } from './signup'
export { NewsletterSignupForm } from './signup-form'
export { UnsubscribeClient } from './unsubscribe-client'
