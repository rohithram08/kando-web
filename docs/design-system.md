# Kando design system

Single source of truth: **CSS variables in `src/index.css`**, exposed as Tailwind classes by `tailwind.config.js`.
Browse everything live at `/styleguide` (dev server only, never shipped). Guardrail tests: `src/design/__tests__/tokens.test.ts`.

## Rules

1. **Never hardcode a colour in UI code.** Use a token class (`bg-surface`, `text-muted-foreground`, `border-border`, `bg-primary/10`). Tokens switch with the theme, so you never need an `isDark ? … : …` ternary.
2. **Add a token to both `:root` and `.dark`.** The test fails if you forget one.
3. **Use the named scales**, not arbitrary values: `text-2xs` / `text-3xs`, `rounded-control|card|sheet`, `shadow-card*`, `duration-fast|base|slow`, `ease-standard`, `z-sticky|overlay|modal|toast`.
4. **Use the primitives** in `src/components/ui` (`Button`, `Badge`, `Card`, `ProgressBar`) before writing a new raw `<button>` or card.
5. Illustration art (mascot, cinema player, avatars) may keep literal hex values. They are artwork, not UI chrome.

## Tokens

| Group | Classes | Notes |
| --- | --- | --- |
| Surfaces | `bg-background` `bg-surface` `bg-surface-muted` `bg-muted` `border-border` | Light = clean white, dark = deep navy. |
| Brand | `bg-primary` (torii red) `bg-accent` (indigo, AI/chat) `bg-secondary` | Each has a `-foreground` pair. |
| Status | `success` `warning` `info` `destructive` | Use `/10`–`/15` alpha for soft backgrounds. |
| Game feel | `xp` (cyan) `streak` (orange) `gold` | Starting palette; tune the HSL in `index.css`. |
| Slime palette | `slime` `slime-lime` `slime-deep` `slime-dark` `slime-cream` `slime-mint` | Was defined but unreachable from Tailwind before. |
| Type | `text-3xs` 10px, `text-2xs` 11px + Tailwind defaults | Replaced ~445 `text-[10px]/[11px]`. |
| Radius | `rounded-control` 12px, `rounded-card` 16px, `rounded-sheet` 24px | Buttons/inputs, cards, modals. |
| Elevation | `shadow-card` `shadow-card-md` `shadow-card-lg` | Theme-aware (stronger in dark). |
| Motion | `duration-fast` 150ms, `duration-base` 200ms, `duration-slow` 320ms, `ease-standard`, `ease-emphasized` | Collapse to ~0 under `prefers-reduced-motion`. |
| Layers | `z-sticky` 30, `z-overlay` 40, `z-modal` 50, `z-toast` 60 | Use instead of `z-[55]`. |

`cn()` (`src/lib/utils.js`) knows these names, so `cn('rounded-md', 'rounded-control')` resolves correctly.

## Components

- `Button`: variants `default | secondary | outline | ghost | soft | success | destructive | link`; sizes `sm | default | lg | xl | icon`; props `fullWidth`, `loading`, `asChild`.
- `Badge`: tones `neutral | brand | success | warning | danger | info | xp | streak | gold`.
- `ProgressBar`: `value` (clamped 0–100), `tone`, `size`, accessible `role="progressbar"`.
- `Card` (+ `CardHeader/Title/Description/Content`): `interactive` adds hover lift.

## Legacy to migrate (not done yet)

| Legacy | Replace with | Scale |
| --- | --- | --- |
| `.btn-3d-primary`, `.btn-3d-slime`, `.btn-primary` | `<Button>` | in `index.css` |
| `.btn-3d-secondary` | `<Button variant="secondary">` or `outline` | in `index.css` |
| `.btn-3d-success` | `<Button variant="success">` | in `index.css` |
| raw `<button>` | `<Button>` | ~576 occurrences |
| `isDark ? … : …` colour ternaries | token classes | ~21 occurrences |
| `.glass-card` (uses raw `gray-800`) | `Card` or a `surface/80` token | `index.css` |

Removed already: `.btn-secondary` and `.badge-*` in `App.css` (zero usages, hardcoded hex).

## Known gaps

- Fonts load from Google Fonts via CSS `@import` (render-blocking; privacy-sensitive). Self-host Inter and Noto Sans JP subsets.
- No visual regression tests yet. A Playwright screenshot suite over `/styleguide` (light + dark) would protect all of the above.
