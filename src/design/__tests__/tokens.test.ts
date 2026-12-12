// Guardrails for the design system. These fail the build when someone adds a
// token to only one theme, references a variable that does not exist, or
// reintroduces ad-hoc pixel text sizes instead of the named scale.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(__dirname, '../../..')
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8')
const tailwind = fs.readFileSync(path.join(root, 'tailwind.config.js'), 'utf8')

function block(selector: string): string {
  // first top-level block whose selector line is exactly `selector {`
  const start = css.indexOf(`\n${selector} {`)
  expect(start, `missing ${selector} block`).toBeGreaterThan(-1)
  const open = css.indexOf('{', start)
  let depth = 0
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i)
  }
  throw new Error(`unterminated ${selector}`)
}

const names = (b: string) => [...b.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gim)].map((m) => m[1])

const light = names(block(':root'))
const dark = names(block('.dark'))

// Tokens that intentionally do not change between themes.
const THEME_INDEPENDENT = new Set([
  '--radius',
  '--ease-standard',
  '--ease-emphasized',
  '--duration-fast',
  '--duration-base',
  '--duration-slow',
])

describe('design tokens', () => {
  it('defines every themed token in both light and dark', () => {
    const missingInDark = light.filter((n) => !THEME_INDEPENDENT.has(n) && !dark.includes(n))
    expect(missingInDark).toEqual([])
    const missingInLight = dark.filter((n) => !light.includes(n))
    expect(missingInLight).toEqual([])
  })

  it('only references CSS variables that exist in tailwind.config.js', () => {
    const used = new Set([...tailwind.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]))
    expect(used.size).toBeGreaterThan(20)
    // --tw-* are Tailwind's own internals, not design tokens.
    const undefinedVars = [...used].filter((n) => !n.startsWith('--tw-') && !light.includes(n))
    expect(undefinedVars).toEqual([])
  })

  it('keeps ad-hoc pixel text sizes out of the UI (use text-2xs / text-3xs)', () => {
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) {
          if (e.name !== 'node_modules' && e.name !== '__tests__') walk(p)
        } else if (/\.(jsx?|tsx?)$/.test(e.name) && /text-\[1[01]px\]/.test(fs.readFileSync(p, 'utf8'))) {
          offenders.push(path.relative(root, p))
        }
      }
    }
    walk(path.join(root, 'src'))
    expect(offenders).toEqual([])
  })

  it('removed the legacy unused button and badge CSS', () => {
    const appCss = fs.readFileSync(path.join(root, 'src/App.css'), 'utf8')
    expect(appCss).not.toMatch(/\.btn-secondary\s*\{/)
    expect(appCss).not.toMatch(/\.badge-(success|warning|error|info)\s*\{/)
  })

  it('does not @import remote fonts in CSS (render-blocking; load them from index.html)', () => {
    expect(css).not.toMatch(/@import\s+url\(['"]?https?:/)
  })
})
