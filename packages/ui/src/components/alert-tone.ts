/**
 * Success and warning tones for `Alert`, mirroring the theme's state colors
 * (`--success`, `--warning`) the way the stock `destructive` variant mirrors
 * `--destructive`. Applied as `className` on a default-variant `Alert`.
 */
export const alertTone = {
  success:
    'text-success *:data-[slot=alert-description]:text-success/90 *:[svg]:text-current',
  warning:
    'text-warning *:data-[slot=alert-description]:text-warning/90 *:[svg]:text-current',
} as const
