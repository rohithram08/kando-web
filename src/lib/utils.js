import { clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// tailwind-merge only knows Tailwind's built-in scale. Register the design-system
// tokens from tailwind.config.js so "px-2 vs px-4"-style conflict resolution also
// works for them (e.g. rounded-md + rounded-control -> the last one wins).
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      rounded: [{ rounded: ['control', 'card', 'sheet'] }],
      'font-size': [{ text: ['2xs', '3xs'] }],
      z: [{ z: ['sticky', 'overlay', 'modal', 'toast'] }],
      duration: [{ duration: ['fast', 'base', 'slow'] }],
      ease: [{ ease: ['standard', 'emphasized'] }],
    },
  },
})

/**
 * Merge conditional className strings and resolve conflicting Tailwind
 * utility classes (e.g. "px-2" vs "px-4") the way the last one wins.
 * Standard shadcn/ui-style helper used by ui/button.jsx and friends.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
