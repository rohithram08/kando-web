/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Semantic design tokens, wired to the CSS variables defined in
        //    src/index.css (:root for light, .dark for dark). This is what
        //    lets components write `bg-surface text-foreground` etc. and
        //    have it adapt to the theme automatically — no isDark ternaries,
        //    no hardcoded hex values.
        border:   'hsl(var(--border) / <alpha-value>)',
        input:    'hsl(var(--input) / <alpha-value>)',
        ring:     'hsl(var(--ring) / <alpha-value>)',

        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',

        surface: {
          DEFAULT:    'hsl(var(--surface) / <alpha-value>)',
          foreground: 'hsl(var(--surface-foreground) / <alpha-value>)',
          muted:      'hsl(var(--surface-muted) / <alpha-value>)',
        },
        card: {
          DEFAULT:    'hsl(var(--surface) / <alpha-value>)',
          foreground: 'hsl(var(--surface-foreground) / <alpha-value>)',
        },

        primary: {
          DEFAULT:    'hsl(var(--primary) / <alpha-value>)',
          foreground: 'hsl(var(--primary-foreground) / <alpha-value>)',
        },
        secondary: {
          DEFAULT:    'hsl(var(--secondary) / <alpha-value>)',
          foreground: 'hsl(var(--secondary-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT:    'hsl(var(--muted) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground) / <alpha-value>)',
        },
        accent: {
          DEFAULT:    'hsl(var(--accent) / <alpha-value>)',
          foreground: 'hsl(var(--accent-foreground) / <alpha-value>)',
        },
        destructive: {
          DEFAULT:    'hsl(var(--destructive) / <alpha-value>)',
          foreground: 'hsl(var(--destructive-foreground) / <alpha-value>)',
        },
        success: 'hsl(var(--success) / <alpha-value>)',
        warning: 'hsl(var(--warning) / <alpha-value>)',
        info:    'hsl(var(--info) / <alpha-value>)',

        // Game-feel colours: one name per meaning, theme-aware.
        xp:      'hsl(var(--xp) / <alpha-value>)',
        streak:  'hsl(var(--streak) / <alpha-value>)',
        gold:    'hsl(var(--gold) / <alpha-value>)',

        // Slime brand palette (already defined in index.css, now usable as classes)
        slime: {
          DEFAULT: 'hsl(var(--slime-primary) / <alpha-value>)',
          lime:    'hsl(var(--slime-lime) / <alpha-value>)',
          deep:    'hsl(var(--slime-deep) / <alpha-value>)',
          dark:    'hsl(var(--slime-dark) / <alpha-value>)',
          cream:   'hsl(var(--slime-cream) / <alpha-value>)',
          mint:    'hsl(var(--slime-mint) / <alpha-value>)',
        },

        // Japan-flag red used for hero gradients / brand marks — kept as a
        // literal (non-theme-reactive) accent since it's meant to always
        // read as "red" regardless of light/dark mode.
        japan: {
          red:    '#bc002d',
          sakura: '#ffb7c5',
          gold:   '#c9a84c',
        },
      },
      fontFamily: {
        sans:     ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        jp:       ['Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'sans-serif'],
        japanese: ['Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'sans-serif'],
      },
      // Type scale: the two sizes the UI actually uses for dense labels.
      // Plain px (no line-height) so they are drop-in for text-[10px]/text-[11px].
      fontSize: {
        '3xs': '10px',
        '2xs': '11px',
      },
      // Semantic radii. Use these in new code instead of picking rounded-xl vs 2xl by eye.
      borderRadius: {
        control: '0.75rem', // buttons, inputs, chips
        card:    '1rem',    // cards, panels
        sheet:   '1.5rem',  // modals, bottom sheets
      },
      // Elevation is theme-aware (see --shadow-* in index.css).
      boxShadow: {
        'card':    'var(--shadow-card)',
        'card-md': 'var(--shadow-card-md)',
        'card-lg': 'var(--shadow-card-lg)',
      },
      // Motion tokens. Durations collapse to ~0 under prefers-reduced-motion.
      transitionDuration: {
        fast: 'var(--duration-fast)',
        base: 'var(--duration-base)',
        slow: 'var(--duration-slow)',
      },
      transitionTimingFunction: {
        standard:   'var(--ease-standard)',
        emphasized: 'var(--ease-emphasized)',
      },
      // Named layers so overlays stop competing with z-[55] / z-[60] guesses.
      zIndex: {
        sticky:   '30',
        overlay:  '40',
        modal:    '50',
        toast:    '60',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
    },
  },
  plugins: [],
}
