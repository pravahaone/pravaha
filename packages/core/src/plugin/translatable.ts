/**
 * What machine translation keeps in sync of each module, by module, for a
 * site to pass to `translatePlugin` for the modules it installs, as a
 * site lists `plugin-search`'s collections: whether a document waits for
 * its publication (every collection with drafts does: the job sends only
 * what is published), and whether its empty locales are machine-written at
 * all. `translate: false` keeps the sync and the stale badge and rewrites
 * nothing, for text a machine must not reword. The slugs are each module's
 * defaults; a site itself lists one it renames, and `glossary` once it is on.
 */
export const PRAVAHA_TRANSLATABLE = {
  // The site identity's localized fields.
  core: { globals: { 'site-identity': {} } },
  content: {
    collections: {
      albums: { requiresPublished: true },
      biographies: { requiresPublished: true },
      facilities: { requiresPublished: true },
      // Machine-translated legal text can misstate an obligation the
      // organization is then bound by, and nobody proofreads a terms page.
      'legal-documents': { translate: false },
      pages: { requiresPublished: true },
      places: { requiresPublished: true },
      posts: { requiresPublished: true },
      // A quote's translation is someone's words, credited.
      quotes: { translate: false },
      'timeline-entries': { requiresPublished: true },
      tags: {},
    },
    globals: { footer: {}, header: {} },
  },
  location: { collections: { activities: {}, locations: {} } },
  publication: {
    collections: {
      'publication-entries': { requiresPublished: true },
      publications: { requiresPublished: true },
      series: {},
    },
  },
  reservation: { collections: { events: { requiresPublished: true } } },
  store: {
    collections: {
      // The taxonomy's names are curated by hand in every locale.
      categories: { translate: false },
      'product-collections': {},
      products: { requiresPublished: true },
    },
  },
} as const
