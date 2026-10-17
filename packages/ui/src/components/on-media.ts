/**
 * Color overrides for a button placed over a photograph or video. They keep
 * one value in light and dark mode, as the photograph does. Apply them as
 * `className` on a `Button` of the matching variant; they override each
 * stock class by name, the dark-mode ones included.
 *
 * `default` uses the brand pinned for media (the palette's
 * `--brand-on-media`). `outline` takes the text color the hero computed for
 * the backdrop and fills with `--on-media-veil`, the color of the hero's
 * scrim, so it adds to the contrast the scrim was sized for where a neutral
 * fill would take from it. The hero must set `--on-media-veil`; without it
 * the fill is black.
 */
export const onMediaButton = {
  default:
    'bg-primary-on-media text-primary-foreground-on-media hover:bg-primary-on-media/85',
  outline:
    'border-current bg-[rgb(var(--on-media-veil,0_0_0)/0.12)] text-current hover:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)] hover:text-current aria-expanded:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)] aria-expanded:text-current dark:border-current dark:bg-[rgb(var(--on-media-veil,0_0_0)/0.12)] dark:hover:bg-[rgb(var(--on-media-veil,0_0_0)/0.22)]',
} as const

export type OnMediaButtonVariant = keyof typeof onMediaButton
