/** The appearances a visitor may choose, in the order a picker offers them. */
export const COLOR_SCHEMES = ['system', 'light', 'dark'] as const

/** The appearance a visitor may choose; `system` follows the device. */
export type ColorSchemeChoice = (typeof COLOR_SCHEMES)[number]

/** The scheme a choice resolves to: `system` becomes the device's setting. */
export type ColorScheme = 'dark' | 'light'

/**
 * The values of `theme.scheme`, the color schemes a site allows. With `'all'`
 * the visitor chooses; with `'light'` or `'dark'` the site shows only that one.
 */
export const COLOR_SCHEME_SETTINGS = ['all', 'light', 'dark'] as const

/** One of {@link COLOR_SCHEME_SETTINGS}. */
export type ColorSchemeSetting = (typeof COLOR_SCHEME_SETTINGS)[number]

/**
 * The local-storage key that holds the visitor's choice. `next-themes`'
 * inline script reads it before first paint and `ColorSchemeProvider`
 * writes it, both from this one definition: two keys would apply a scheme
 * on load and revert it on the first interaction. It is not a plain
 * `theme`, which a site's own script on the same origin may use.
 */
export const COLOR_SCHEME_STORAGE_KEY = 'theme:colorScheme'

/**
 * The attribute the palette CSS selects on; the generated palettes are
 * written against it, so changing it means regenerating every palette.
 * Absent, where no script has run, means "let `prefers-color-scheme`
 * decide".
 */
export const COLOR_SCHEME_ATTRIBUTE = 'data-theme'
