import type { PluginLanguage } from '../types'

/**
 * The panel's strings for the platform itself, under the `core` namespace: the
 * Roles view and the dashboard's role cards, the grant row on an account, and
 * the fields, roles and capabilities the platform declares itself. Every module
 * words its own components the same way from its own namespace. Spanish has a
 * file of its own with every key of this one; a site's own value for a key
 * wins.
 */
export const enTranslations = {
  core: {
    'storage.imageNotCleaned':
      '{{name}} is not an image the site can save without what its camera wrote, such as the place it was taken. Save it as JPEG, PNG or WebP and upload it again.',
    'agents.updatedVia.description':
      'How the last save arrived: REST is the panel or the site, MCP an AI agent acting for the person in Updated by, local the server itself (a seed, an import, a job). Empty for a save from before it was recorded.',
    'agents.updatedVia.label': 'Last saved through',
    'capabilities.assignRoles':
      "Grant and end anyone's roles, anywhere on the site. No role but the superuser's carries it.",
    'capabilities.manage':
      'Change or remove any file in the media library, whoever added it. A file is shared by every page that shows it, so this is the content administrator’s.',
    'capabilities.panel':
      'Enter the admin panel. It opens the door and nothing behind it: what is listed there follows from the other capabilities held.',
    'capabilities.removeAccounts':
      'Remove an account from the admin panel. A person closes their own from their account page. No role carries it: it is the superuser’s.',
    'capabilities.runJobs':
      'Run the job queue by hand. Jobs make real, billed calls; the scheduler runs them with its secret. No role carries it: it is the superuser’s.',
    'capabilities.siteIdentity':
      'Change the site’s identity: its name and description, its social image, and what search engines and link previews are told.',
    'capabilities.upload':
      'Add a file to the media library. Every role whose work attaches an image carries it: a post’s, a product’s, a location’s, an event’s.',
    'content.capabilities.manageAlbums':
      'Create, change and remove photo albums that are not published; say who may see an album or a photo; review every photo and say who is in it; change or remove any photo. Read every album and photo, published or not. Publishing an album, or changing or removing a published one, also takes the capability to publish.',
    'content.capabilities.manageHeaderAndFooter':
      'Change the site’s header and footer: their menus, columns and notices.',
    'content.capabilities.manageForms':
      'Build and remove forms, say whom a form notifies, and read and remove what visitors sent through them.',
    'content.capabilities.updateLegalDocuments':
      'Change the text of the legal documents (terms, privacy and the like) that are not published. Not which documents exist. Publishing a new version, which asks every member to accept again, or changing a published document, also takes the capability to publish.',
    'content.capabilities.manageLegalDocuments':
      'Create or remove a legal document: a structural act with compliance consequences, since app stores and payment processors link to them. Removing a published one, or creating one already published, also takes the capability to publish. No role bundles it: it is the superuser’s.',
    'content.capabilities.managePages':
      'Create, change and remove pages that are not published, and read a page or a post that is not published yet. Publishing one, or changing or removing a published one, also takes the capability to publish.',
    'content.capabilities.addPhotos':
      'Add photos to an album, and change or remove the photos one added while they wait for review. Read every album and photo in the panel. Never reviews a photo, says who may see one, or publishes an album.',
    'content.capabilities.managePosts':
      'Create, change and remove any post that is not published, whoever wrote it, and read a page or a post that is not published yet. Publishing one, or changing or removing a published one, also takes the capability to publish.',
    'content.capabilities.publishContent':
      'Publish and unpublish pages, posts, photo albums and legal documents, and the biographies, places, facilities, timeline entries and quotes kept beside them, and change or remove a published one. It reaches what its holder already keeps or writes: every page for whoever keeps pages, any post for whoever keeps every post, one’s own for whoever writes, the albums for whoever keeps them, the legal documents for whoever keeps their text. Alone it reaches nothing. Whoever keeps or writes without it saves drafts for a holder to publish.',
    'content.capabilities.manageRedirects':
      'Create, change and remove redirects from one address to another.',
    'content.capabilities.reindexSearch':
      'Write the search index by hand. The site keeps it as documents are published. No role bundles it: it is the superuser’s.',
    'content.capabilities.manageTags':
      'Create, change and remove the tags posts are filed under.',
    'content.capabilities.authorPosts':
      'Write posts: create one, and change or remove the posts one is listed on as an author while they are not published, and no others. Add a tag or a category a post needs. Read a page or a post that is not published yet. Publishing one also takes the capability to publish.',
    'content.roles.administrator.description':
      'Every page, post, tag, album, photo and media file, the forms and what visitors sent through them, the redirects, the header, the footer, the text of the legal documents and the site’s identity. Cannot manage accounts or grant roles, nor create or remove a legal document.',
    'content.roles.administrator.label': 'Content administrator',
    'content.roles.author.description':
      'Writes posts and uploads media; changes and removes only the posts they are listed on, while those are drafts, and adds a tag or a category a post needs. Publishes nothing. No pages, no globals, nobody else’s posts.',
    'content.roles.author.label': 'Author',
    'content.roles.editor.description':
      'Every page, post, tag, album, photo and media file. Not the forms, the redirects, the header and footer or the legal documents. For a site that separates editing from running the content module; most grant the administrator instead.',
    'content.roles.editor.label': 'Editor',
    'content.roles.photographer.description':
      'Adds photos to the albums, and changes or removes their own until they are reviewed. Sees every album and photo in the panel, reviewed or not. Reviews nothing, says nothing of who may see a photo, and publishes nothing.',
    'content.roles.photographer.label': 'Photographer',
    'donation.capabilities.readDonations':
      'Read every donation and every recurring donation, whoever made it, with the internal note beside it, and download any completed donation’s receipt. A donor reads their own without it.',
    'donation.capabilities.manageDonations':
      'Enter a donation that arrived by check, cash or a payment service, correct or remove one, say which location a donation is for, correct a recurring donation’s record, confirm a donation from the payments inbox, and send a donation’s receipt.',
    'donation.roles.administrator.description':
      'Answers for donations: everything the donation recorder may do, and the legal entities whose name, tax identification number, address and signature receipts and annual letters print.',
    'donation.roles.administrator.label': 'Donations administrator',
    'donation.roles.recorder.description':
      'Enters, corrects and removes donations: reads every donation and recurring donation, enters the ones that arrive outside the card processor, corrects them, names the location a donation is for, confirms them from the payments inbox and sends receipts. Does not change the legal entities a receipt prints.',
    'donation.roles.recorder.label': 'Donation recorder',
    'grants.chooseRole': 'Choose a role. The Roles view says what each may do.',
    'grants.description':
      'The roles this account holds. A role is a job declared in code; the Roles view says what each may do. Only a superuser changes this, and a grant past its end date grants nothing.',
    'grants.fixedOnceSaved':
      'Fixed once saved: end this grant and add another to change it.',
    'grants.grant': 'Grant {{number}}',
    'grants.locationsDescription':
      'Where the role holds: it is granted per location, and does nothing elsewhere.',
    'grants.noPanel': 'No admin panel.',
    'grants.notDeclared': '{{role}} (not declared)',
    'grants.notDeclaredDescription':
      'This site does not declare this role; it grants nothing.',
    'grants.noteDescription': 'Why: "desk volunteer for the autumn fair".',
    'grants.opensPanel': 'Opens the admin panel.',
    'grants.plural': 'Grants',
    'grants.role': 'Role',
    'grants.roleAndKey': '{{label}} ({{key}})',
    'grants.roleDescription':
      'As <module>:<role>, for example reservation:check-in. Fixed once saved: end this grant and add another to change it.',
    'grants.singular': 'Grant',
    'grants.twoFactorEnforced':
      'Asks for two-step verification: it grants nothing until they enroll.',
    'grants.twoFactorNotEnforced':
      'Asks for two-step verification (not enforced here).',
    'grants.until': ' · until {{day}}',
    'grants.untilDescription':
      'When the grant ends. Read at every check, so nobody has to remember to remove it. Empty means until revoked.',
    'location.capabilities.manageActivities':
      'Create and change what recurs at each location: its classes, meetings and other regular sessions, when they are held through the year, who leads them and how to join.',
    'location.capabilities.manageLegalEntities':
      'Create and change legal entities: the legal name, tax identification number, mailing address, signature and signatory that receipts and letters print for the locations that name them.',
    'location.capabilities.manageLocations':
      'Create and change the places the organization operates from: name, address, phones, what other modules keep on a location (its booking settings, whether orders are collected there), which legal entity it belongs to, and which one is the main location.',
    'location.capabilities.updateTimeZones':
      'Correct a place’s time zone once it is saved: every session at the place, past ones included, keeps its clock time in the corrected zone. No role bundles it: it is the superuser’s.',
    'location.roles.administrator.description':
      'Manages the places the organization operates from and the legal entities they belong to: adds and changes locations and what recurs at each, marks the main location, and records each legal entity’s name, tax identification number, address and signatory. Names nobody to a job: roles, and where they hold, are the superuser’s to grant.',
    'location.roles.administrator.label': 'Locations administrator',
    'media.luminanceDescription':
      'Measured automatically on upload. Drives the contrast scrim for text over this image.',
    'meta.contactEmailDescription':
      'Used as the outgoing "from" address for transactional email.',
    'meta.defaultOgImageDescription':
      'Fallback social-share (Open Graph) image for pages/posts that do not set their own.',
    'meta.siteDescriptionDescription':
      'A short tagline/description used as a fallback for page metadata and the web app manifest. Auto-translated like ordinary content.',
    'meta.siteNameDescription':
      "The organization's full name. Machine translation is deliberately skipped for this field - enter a locale-specific override yourself if you want a different name per locale, otherwise it falls back to this default-locale value everywhere.",
    'meta.siteNameShortDescription':
      'A short name (e.g. for the browser tab / home-screen icon label). Same manual-only translation policy as siteName.',
    'meta.siteTwitterHandleDescription':
      'e.g. @YourOrg - used as the Twitter/X card creator handle.',
    'nudges.done': 'Done',
    'nudges.progress': '{{done}} of {{total}} done',
    'nudges.requiredHeading': 'Needs your attention',
    'nudges.stepsHeading': 'Setting up the site',
    'payment.capabilities.reconcilePayments':
      'Process the payments inbox: read what arrived outside the card processor, import a bank’s export, set a row aside, keep the details saved about a payer, and read an account’s Stripe customer id. Allocating a payment to a donation, a booking or an order also takes that module’s own capability.',
    'payment.capabilities.managePaymentInstructions':
      'Say where people send money that does not go through the card processor: whom a check is made out to, a payment service’s address or link, the bank details; and link the organization’s own bank account to the payments inbox. A changed address redirects money, so no role carries it: it is the superuser’s.',
    'payment.roles.bookkeeper.description':
      'Processes the payments inbox: reads what arrived by bank transfer, check or a payment service, imports the bank’s export, sets rows aside and keeps the details saved about a payer. To allocate a payment to a donation, a booking or an order they also need that module’s role.',
    'payment.roles.bookkeeper.label': 'Bookkeeper',
    'policy.abandonedCheckoutDays': 'Days a checkout that was not paid is kept',
    'policy.addressLookup': 'Address lookup (Google)',
    'policy.altText': 'Image descriptions by a vision model',
    'policy.bankFeed': 'The bank feed (Stripe Financial Connections)',
    'policy.bankFeedReadMinutes': 'Minutes between two reads of the bank feed',
    'policy.donations': 'Donations',
    'policy.failedMailDays': 'Days an email that could not be sent is kept',
    'policy.formSubmissionsKeptDays':
      'Days the longest-keeping form keeps its submissions, of the forms that delete them',
    'policy.formsKeptForever': 'A form that keeps its submissions for ever',
    'policy.machineTranslation': 'Machine translation of the pages staff write',
    'policy.newsletters': 'Newsletters',
    'policy.store': 'The store',
    'policy.stripe': 'Card payments (Stripe)',
    'policy.texts': 'Text messages',
    'policy.unfoundZelleBusinessDays':
      'Business days before a reported Zelle not found is mailed about',
    'publication.capabilities.managePublicationFiles':
      'Add a publication’s files and replace them, and read every file, restricted or not. Not remove one.',
    'publication.capabilities.managePublications':
      'Create, change, publish and remove publications, their entries and the series that group them, say who may read each, and read every one of them, published or not, restricted or not.',
    'publication.capabilities.readRestrictedPublications':
      'Read and download the published publications marked restricted. It works on nothing: a site bundles it into a role of its own for the people a restricted publication is for (trustees, a committee).',
    'publication.capabilities.deletePublicationFiles':
      'Remove a publication’s file. A file is what readers downloaded and what an edition is; removing one is not housekeeping. No role bundles it: it is the superuser’s.',
    'publication.roles.administrator.description':
      'Everything about publications: creates, changes, publishes and removes them, their entries and series, says who may read each, and manages their files. Reads every publication, restricted or not.',
    'publication.roles.administrator.label': 'Publications administrator',
    'publication.roles.librarian.description':
      'Manages the publications’ files: adds and replaces the PDFs and e-books, and reads every file, restricted or not. Does not change a publication or say who may read it.',
    'publication.roles.librarian.label': 'Librarian',
    'reservation.capabilities.manageBookings':
      'Read and change any registration or stay: outside the self-service windows, over capacity with a reason, vouch for a registration, book a hosted guest, open a payment page on someone’s behalf.',
    'reservation.capabilities.confirmStays':
      'Confirm a stay at any location, coordinator there or not.',
    'reservation.capabilities.coordinateEventsAt':
      'Check people in at the events at the locations your grant names, and confirm a registration there past capacity, from the waitlist or waiting for staff. Events elsewhere are not shown.',
    'reservation.capabilities.coordinateStaysAt':
      'Read the stays at the locations your grant names, assign their rooms and confirm them. Stays elsewhere are not shown.',
    'reservation.capabilities.checkInGuestsAt':
      'Check guests in at events at the locations your grant names: see who is registered, mark people as arrived, record money taken at check-in, register a walk-in, add a name to a party while there is room. Where an event names its check-in staff, only at the events that name you.',
    'reservation.capabilities.manageEvents':
      'Create and change events: their sessions, capacity, prices, waiver and links.',
    'reservation.capabilities.stayWithoutCharge':
      'Stay without charge: every stay you request costs nothing, for your whole party. A coordinator still confirms it.',
    'reservation.capabilities.manageStaySetup':
      'Set up stays: stay types with their prices and waivers, rooms and schedules.',
    'reservation.policy.appleWallet': 'Tickets in Apple Wallet',
    'reservation.policy.events': 'Registrations for events',
    'reservation.policy.googleWallet': 'Tickets in Google Wallet',
    'reservation.policy.hostedGuestContactDays':
      'Days after a booking ends that a guest’s contact details are kept',
    'reservation.policy.selfServiceHours':
      'Hours before a booking until a guest may change or cancel it',
    'reservation.policy.stays': 'Stays',
    'reservation.roles.administrator.description':
      'Runs events and stays: everything the roles below may do but stay without charge, and sets up events, stay types, rooms, prices and waivers, and confirms a stay anywhere.',
    'reservation.roles.administrator.label': 'Reservations administrator',
    'reservation.roles.bookings.description':
      'Manages registrations and stays once they exist: reads and changes any of them, over capacity with a reason, vouches, books a hosted guest. Does not set up events or prices, and confirms a stay only where also granted Stay coordinator.',
    'reservation.roles.bookings.label': 'Bookings',
    'reservation.roles.check-in.description':
      'Checks guests in, from the site, at the events at the locations the grant names, or, where an event names its check-in staff, at the events that name the person: finds a registration, marks people as arrived, records money taken, registers a walk-in. No admin panel, and reads no registration except at check-in. Granted per location; give it an end date for a volunteer.',
    'reservation.roles.check-in.label': 'Front desk',
    'reservation.roles.event-coordinator.description':
      'Manages the events at the locations the grant names: checks people in at them, sees their registrations and no others, and confirms one past capacity, from the waitlist or by vouching for it. Granted per location.',
    'reservation.roles.event-coordinator.label': 'Event coordinator',
    'reservation.roles.free-stay.description':
      'Stays at any location without charge: every stay this account requests costs nothing, for its whole party, and a coordinator still confirms it. Part of no other role; grant it beside whatever else staff or a volunteer holds, with an end date for a volunteer.',
    'reservation.roles.free-stay.label': 'Stays without charge',
    'reservation.roles.stay-coordinator.description':
      'Confirms stays at the locations the grant names: sees those stays and no others, assigns a room, confirms or declines. Granted per location.',
    'reservation.roles.stay-coordinator.label': 'Stay coordinator',
    'roleWords.superuser.description':
      "Everything, on every module, and the only role that grants or ends anyone's roles. Never granted from the panel: from a shell with `payload users:grant-role`, or by BOOTSTRAP_ADMIN_EMAILS. Keep it to the one or two people who run the site.",
    'roleWords.superuser.label': 'Superuser',
    'roles.bootReportClean': 'The boot report has no warnings.',
    'roles.dashboardHeading': 'What you are here to do',
    'roles.everyCapability': 'Every capability, of every module.',
    'roles.everyRole': 'Every role on this site',
    'roles.denyByDefaultHeading': 'What deny-by-default access would change',
    'roles.denyByDefaultIn': 'Deny-by-default access is in',
    'roles.denyByDefaultMode': 'mode.',
    'roles.denyByDefaultReport':
      'Since this server started, in report mode: operations a collection’s own access let through that deny-by-default access would refuse.',
    'roles.forPanelPeople':
      'This view is for people who work in the admin panel.',
    'roles.fromRoles': 'From the roles your account holds.',
    'roles.grantsEnding': 'Grants ending in the next {{days}} days:',
    'roles.heldBy': 'Held by:',
    'roles.holdsNoRole': 'Your account holds no role on this site.',
    'roles.intro':
      'A role is a job declared in code: a bundle of capabilities, which are what the site’s checks ask for. This page is read from those declarations, so it says what the site does. Nothing here can be changed: what a role grants is changed in code, and who holds one on the account, by a superuser.',
    'roles.nobody': 'nobody',
    'roles.none': 'none.',
    'roles.notDeclared': '(not declared)',
    'roles.notInForce': '{{roles}}: not in force yet.',
    'roles.roles': 'Roles',
    'roles.saysWhat': 'says what it may do.',
    'roles.siteState': 'The site’s state',
    'roles.tagAudience': 'an audience: {{label}}',
    'roles.tagFromShell': 'granted from a shell only',
    'roles.tagNoPanel': 'no admin panel',
    'roles.tagNotEnforced': ' (not enforced here)',
    'roles.tagOff': 'off: shipped, not offered',
    'roles.tagOn': 'on',
    'roles.tagPanel': 'opens the admin panel',
    'roles.tagTwoFactor': 'asks for two-step verification',
    'roles.twoFactorEnforced':
      'A role that asks for two-step verification grants nothing until its holder has enrolled.',
    'roles.twoFactorNotEnforced':
      'Two-step verification is not enforced on this site: a role that asks for it works without it.',
    'roles.untilDay': ' (until {{day}})',
    'roles.waitingOne':
      'This role asks for two-step verification, and your account has not enrolled. Enroll from your account’s security page on the site, then come back.',
    'roles.waitingMany':
      'These roles ask for two-step verification, and your account has not enrolled. Enroll from your account’s security page on the site, then come back.',
    'roles.whereItWorks': 'Where it works:',
    'roles.yoursUntil': 'Yours until',
    'store.capabilities.manageProducts':
      'Create, change, publish and remove products, their variants and options, prices, images and the categories and collections that group them, and read a product that is not published yet.',
    'store.capabilities.manageStoreSettings':
      'Manage the coupons; remove an order, and read and correct customers’ carts and payment records. Shipping and tax rates are set in the site’s configuration.',
    'store.capabilities.manageOrders':
      'Read every order and what was paid for it, mark one shipped or collected, record a payment taken when it is collected, and settle an order from the payments inbox. A customer reads and cancels their own without it.',
    'store.capabilities.manageInventory':
      'Change how many of a product or a variant each location holds, and nothing else about it; read a product that is not published yet.',
    'store.roles.administrator.description':
      'Answers for the store: everything the merchandiser and fulfillment may do, and coupons, customers’ carts and the removal of an order.',
    'store.roles.administrator.label': 'Store administrator',
    'store.roles.fulfillment.description':
      'Processes the orders at every location: reads each one, marks it shipped or collected, records a payment taken at pickup and settles an order from the payments inbox. Does not change a product, a price or a coupon.',
    'store.roles.fulfillment.label': 'Fulfillment',
    'store.roles.merchandiser.description':
      'Keeps what the store sells: products, variants, prices, images, the categories and collections that group them, and the stock counts. Reads no order and no customer.',
    'store.roles.merchandiser.label': 'Merchandiser',
    'store.roles.inventory-manager.description':
      'Manages the stock counts of every location, and nothing else about a product. Reads no order and no customer.',
    'store.roles.inventory-manager.label': 'Inventory manager',
    'subscription.capabilities.readIssues':
      'Read what was sent, to whom and when; see what sending a document again would do; and withdraw an issue that is scheduled and has not gone out.',
    'subscription.capabilities.manageIssueRecords':
      'Write or remove an issue’s record by hand, and read a subscriber’s confirmation and unsubscribe tokens. The module writes issues itself, and removing a sent one destroys the record of what was sent to whom. No role bundles it: it is the superuser’s.',
    'subscription.capabilities.resendIssues':
      'Send a published document again, to every subscriber of its tags, with the reason recorded. Whoever composes is not thereby whoever presses send.',
    'subscription.capabilities.manageSubscribers':
      'Read the subscriber list and the do-not-mail list, add an address to either, correct a row and remove a subscriber. Not take an address off the do-not-mail list: that mails someone who asked for silence.',
    'subscription.capabilities.removeSuppressions':
      'Remove or change an entry on the do-not-mail list, either of which can make an address mailable again after it asked for silence, bounced or was erased. No role bundles it: it is the superuser’s.',
    'subscription.events.remindDaysBefore':
      'Days before the event to remind subscribers',
    'subscription.events.remindDaysBeforeDescription':
      'Sends the event again to the subscribers of its tags who have not registered, this many days before it starts. Leave empty for no reminder.',
    'subscription.roles.administrator.description':
      'Answers for what is mailed: everything the list manager may do, and sends a published document again. Does not take an address off the do-not-mail list.',
    'subscription.roles.administrator.label': 'Subscription administrator',
    'subscription.roles.list-manager.description':
      'Reads what was sent and to whom, manages the do-not-mail list, previews a second send and withdraws a scheduled issue. Does not send anything again.',
    'subscription.roles.list-manager.label': 'List manager',
    'users.preferences': 'Preferences',
    'users.publicIdDescription':
      'System-derived external reference. Not guaranteed unique. Never editable.',
    'users.themeDescription':
      'Which theme they prefer: system, light or dark. Never a signup default.',
    'profile.capabilities.create':
      'Create an account for a person who has none, after looking for them: a check from a new donor, a guest who booked by phone. The email address given is unverified until its owner signs in with it, and one that any account already holds is refused. A second account for one person is hard to undo, which is why few hold this.',
    'profile.capabilities.updateUsers':
      'Correct another person’s record when they ask: their name, how to address them, language and time zone, birthdate, relationships, addresses and phone numbers. A phone number changed this way is unverified until its owner verifies it. Not their email addresses, nor anything else that proves who they are.',
    'profile.capabilities.eraseUsers':
      'Erase a person’s account for good. No role bundles it: it is the superuser’s.',
    'profile.capabilities.find':
      'Find a person with an account, to attach a record to them or see whose it is: their name, email address and primary phone number, and nothing else of their record.',
    'profile.capabilities.manageCredentials':
      'Change what proves who a person is and how they sign in: email addresses and their verification, a phone verified out of band, two-step settings, terms acceptance, the age restriction, and the dates an account was memorialized, erased or asked to be deleted; read sign-in records. No role bundles it: it is the superuser’s.',
    'profile.capabilities.manageUserRecords':
      'Delete a note or a document, change a colleague’s note, and clear out merge requests.',
    'profile.capabilities.memorializeUsers':
      'Memorialize the account of someone who has died. No role bundles it: it is the superuser’s.',
    'profile.capabilities.mergeUsers':
      'Start a merge of two accounts that are the same person, carry it out once both mailboxes have confirmed, and cancel a request that has gone stale.',
    'profile.capabilities.readUsers':
      'Read a person’s whole record: how to reach them, their addresses, dates and relationships, and what the account has been through. Not who holds which role, which is the superuser’s to read.',
    'profile.capabilities.reassignUserRecords':
      'Move one person’s records to another account. No role bundles it: it is the superuser’s.',
    'profile.capabilities.writeUserRecords':
      'Write notes about a person and upload documents for them, read every note, document and journal entry, and resend a verification email that never arrived.',
    'profile.roles.administrator.description':
      'Answers for the register of people: everything the registrar may do, and creates an account for a person who has none, deletes a note or a document, changes a colleague’s note and clears out merge requests. Does not erase or memorialize an account, move records between accounts, or grant roles: those are the superuser’s.',
    'profile.roles.administrator.label': 'People administrator',
    'profile.roles.registrar.description':
      'Manages the register of people: reads a person’s record and corrects it when they ask, writes notes and uploads documents for them, reads the journal of what an account has been through, merges two accounts that are one person, and resends a verification email. Does not create an account for someone: that is the people administrator’s.',
    'profile.roles.registrar.label': 'Registrar',
    'profile.policy.accountRecoveryDays':
      'Days a closed account can be reopened',
    'profile.policy.ageOfMajority': 'Age of majority, in years',
    'profile.policy.appleSignIn': 'Sign in with Apple',
    'profile.policy.birthdate': 'A birthdate asked for, stored encrypted',
    'profile.policy.closedAccountsErased':
      'A closed account erased when its recovery window ends',
    'profile.policy.erasureWarningDays':
      'Days before erasure that a closed account is warned',
    'profile.policy.firstNameRequired': 'A first name asked for at sign-up',
    'profile.policy.googleSignIn': 'Sign in with Google',
    'profile.policy.gravatar': 'Profile pictures from Gravatar',
    'profile.policy.knownBrowserDays':
      'Days a browser stays known after a sign-in',
    'profile.policy.lastSignInMethodDays':
      'Days the last sign-in method is remembered',
    'profile.policy.minimumAge': 'Minimum age for an account, in years',
    'profile.policy.sessionDays': 'Days a session lasts',
    'profile.policy.trustedDeviceDays':
      'Days a trusted device skips the second factor',
    'profile.policy.tiers':
      "A person's standing with the organization (a tier such as volunteer), recorded by staff",
    'profile.policy.turnstile':
      'Spam protection on sign-up (Cloudflare Turnstile)',
  },
}

/** English as one of Payload's languages, for the map in `../index.ts`. */
export const en: PluginLanguage = {
  dateFNSKey: 'en-US',
  translations: enTranslations,
}
