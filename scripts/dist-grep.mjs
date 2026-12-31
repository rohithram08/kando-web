#!/usr/bin/env node
/**
 * "dist grep" gate (defined in G2; the repo had no prior definition). Fails if the built frontend contains
 * secrets, server-only config names, dev URLs or source maps, or if the service worker is mis-built.
 *   node scripts/dist-grep.mjs [distDir] [--kill]
 * Scans dist/index.html, dist/assets/**, dist/sw*.js. Public docs/data under dist/ are not scanned.
 */
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const kill = args.includes('--kill')
const dist = path.resolve(args.find((a) => !a.startsWith('--')) || 'dist')

const FORBIDDEN = [
  ['Groq API key (gsk_...)', /gsk_[A-Za-z0-9]{20,}/],
  ['GROQ_API_KEY name', /GROQ_API_KEY/],
  ['OpenAI-style key', /\bsk-[A-Za-z0-9]{20,}/],
  ['Anthropic-style key', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWS access key id', /\bAKIA[0-9A-Z]{16}\b/],
  ['server secret names', /\b(JWT_SECRET|JWT_REFRESH_SECRET|DATABASE_URL|MYSQL_PASSWORD|SMTP_PASS(WORD)?|RESEND_API_KEY|MOCK_EXAM_RO_DATABASE_URL|MOCK_EXAM_AUDIO_SECRET)\b/],
  ['Mock Exam bank leak', /\b(n5-official-01|n5-practice-pool|correctOptionIndex)\b/],
  ['Koe server-only flags', /\bKOE_(AI_ENABLED|AI_USER_DAILY_CAP|AI_GLOBAL_DAILY_CAP|TIPS_REVIEWED|TOUGH_WORD_THRESHOLD)\b/],
  ['dev API target', /localhost:3001/],
  ['sourceMappingURL', /sourceMappingURL=/],
]

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) yield* walk(p)
    else yield p
  }
}

const problems = []
const files = [path.join(dist, 'index.html'), ...fs.readdirSync(dist).filter((f) => /^sw.*\.js$/.test(f)).map((f) => path.join(dist, f))]
if (fs.existsSync(path.join(dist, 'assets'))) files.push(...walk(path.join(dist, 'assets')))
if (!fs.existsSync(path.join(dist, 'index.html'))) problems.push('dist/index.html missing')

let scanned = 0
for (const f of files.filter((x) => fs.existsSync(x))) {
  if (f.endsWith('.map')) { problems.push(`source map shipped: ${path.relative(dist, f)}`); continue }
  if (!/\.(js|css|html|json|svg|txt)$/.test(f)) continue
  const text = fs.readFileSync(f, 'utf8'); scanned++
  for (const [name, re] of FORBIDDEN) if (re.test(text)) problems.push(`${name} in ${path.relative(dist, f)}`)
}

// service worker build checks
const sw = path.join(dist, 'sw.js')
if (!fs.existsSync(sw)) problems.push('dist/sw.js missing')
else {
  const src = fs.readFileSync(sw, 'utf8')
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  if (kill) {
    if (!src.includes('KILL-SWITCH')) problems.push('--kill: dist/sw.js is not the kill-switch worker')
    if (/addEventListener\(\s*['"]fetch['"]/.test(code)) problems.push('kill worker must not handle fetch')
  } else {
    if (src.includes('__SW_VERSION__')) problems.push('sw.js still contains the __SW_VERSION__ placeholder (version not stamped)')
    if (!/var VERSION = '[0-9a-f]{12}'/.test(src)) problems.push('sw.js VERSION is not a 12-char build hash')
    if (/clients\s*\.\s*claim\s*\(/.test(code)) problems.push('sw.js calls clients.claim()')
  }
  for (const needed of ['offline.html', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']) {
    if (!fs.existsSync(path.join(dist, needed))) problems.push(`missing ${needed}`)
  }
}

if (problems.length) {
  console.error(`dist-grep FAILED (${problems.length}):\n - ` + problems.join('\n - '))
  process.exit(1)
}
console.log(`dist-grep OK: ${scanned} files scanned in ${dist}${kill ? ' (kill build)' : ''}`)
