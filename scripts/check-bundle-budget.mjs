#!/usr/bin/env node
// Fails the build when first-load JavaScript regresses.
//   npm run build && npm run check:bundle
//
// Checks, against dist/:
//   1. gzipped size of everything the entry statically loads (entry + shared chunks)
//   2. that heavy on-demand chunks (content provider, locale/curriculum JSON,
//      kanji strokes, three.js, charts) are never statically imported by the
//      entry or by the public landing page.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const dist = path.resolve(process.argv[2] || 'dist')
const assets = path.join(dist, 'assets')

const BUDGET_KB_GZ = { entry: 230, landing: 270 } // entry+shared, and landing incl. its entry graph
const FORBIDDEN = /^(provider|curriculum|ui|verifiedKanjiStrokes|three|charts|scenarios)-/

const read = (f) => fs.readFileSync(path.join(assets, f))
const gz = (f) => zlib.gzipSync(read(f), { level: 9 }).length

// Static graph: `from"./x.js"` / `import"./x.js"` at module level (dynamic import("./x.js") is excluded).
function staticDeps(file, seen = new Set()) {
  if (seen.has(file)) return seen
  seen.add(file)
  const src = read(file).toString('utf8')
  for (const m of src.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) {
    // skip dynamic: import("./x.js") has a "(" right before the string
    const idx = m.index + m[0].indexOf('"')
    if (src[idx - 1] === '(') continue
    staticDeps(m[1], seen)
  }
  return seen
}

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const entry = html.match(/src="\/assets\/(index-[^"]+\.js)"/)?.[1]
if (!entry) throw new Error('could not find entry script in dist/index.html')
const preloads = [...html.matchAll(/rel="modulepreload"[^>]*href="\/assets\/([^"]+\.js)"/g)].map((m) => m[1])

let failed = false
const fail = (msg) => { console.error('✗ ' + msg); failed = true }
const kb = (n) => (n / 1024).toFixed(0)

const entryGraph = new Set([...staticDeps(entry), ...preloads.flatMap((p) => [...staticDeps(p)])])
const entryGz = [...entryGraph].reduce((n, f) => n + gz(f), 0)
console.log(`entry graph: ${entryGraph.size} files, ${kb(entryGz)} KB gzipped (budget ${BUDGET_KB_GZ.entry} KB)`)
if (entryGz / 1024 > BUDGET_KB_GZ.entry) fail(`entry graph is ${kb(entryGz)} KB gz, over the ${BUDGET_KB_GZ.entry} KB budget`)
for (const f of entryGraph) if (FORBIDDEN.test(f)) fail(`entry statically loads heavy chunk ${f}`)

const landing = fs.readdirSync(assets).find((f) => /^LandingPage-.*\.js$/.test(f))
if (landing) {
  const g = new Set([...entryGraph, ...staticDeps(landing)])
  const total = [...g].reduce((n, f) => n + gz(f), 0)
  console.log(`landing page (entry + page): ${kb(total)} KB gzipped (budget ${BUDGET_KB_GZ.landing} KB)`)
  if (total / 1024 > BUDGET_KB_GZ.landing) fail(`landing page is ${kb(total)} KB gz, over the ${BUDGET_KB_GZ.landing} KB budget`)
  for (const f of g) if (FORBIDDEN.test(f)) fail(`landing page statically loads heavy chunk ${f}`)
}

if (failed) process.exit(1)
console.log('✓ bundle budget OK')
