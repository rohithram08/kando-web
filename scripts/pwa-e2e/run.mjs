#!/usr/bin/env node
/**
 * PWA end-to-end check (G2): install, minimal precache, offline shell, update flow, stale chunk, iOS hint,
 * and the real kill-switch worker, in real headless Chromium against real production builds.
 *
 * Needs (NOT added to package.json on purpose; install without saving):
 *   npm i --no-save playwright-core @sparticuz/chromium
 * Build the two variants first:
 *   VITE_PWA_ENABLED=true npx vite build --outDir /tmp/dist-pwa --emptyOutDir
 *   PWA_KILL_SWITCH=1 VITE_PWA_ENABLED=true npx vite build --outDir /tmp/dist-kill --emptyOutDir
 * Run:
 *   PWA_E2E_NORMAL=/tmp/dist-pwa PWA_E2E_KILL=/tmp/dist-kill node scripts/pwa-e2e/run.mjs
 * Optional: PWA_E2E_MODULES=/dir/with/node_modules (where the two packages above live), CHROMIUM_PATH=/path/to/chrome
 *
 * This runs headless Chromium only. It says nothing about Safari/iOS, Firefox, or real installed-app behaviour.
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { startServer } from './server.mjs'

const modulesDir = process.env.PWA_E2E_MODULES ? path.resolve(process.env.PWA_E2E_MODULES) : process.cwd()
const req = createRequire(path.join(modulesDir, 'noop.js'))
const { chromium } = req('playwright-core')
let exe = process.env.CHROMIUM_PATH
let launchArgs = ['--no-sandbox']
if (!exe) {
  const sp = (await import(pathToFileURL(req.resolve('@sparticuz/chromium')).href)).default
  exe = await sp.executablePath()
  launchArgs = [...sp.args, '--no-sandbox']
}

const NORMAL = process.env.PWA_E2E_NORMAL || '/tmp/dist-pwa'
const KILL = process.env.PWA_E2E_KILL || '/tmp/dist-kill'
const results = []
let failed = 0
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function step(name, fn) {
  try { const detail = await fn(); results.push({ name, ok: true, detail }); console.log(`PASS  ${name}${detail ? '  - ' + detail : ''}`) }
  catch (e) { failed++; results.push({ name, ok: false, detail: e.message }); console.log(`FAIL  ${name}\n      ${e.message}`) }
}
const assert = (c, m) => { if (!c) throw new Error(m) }
async function until(fn, { timeout = 10000, every = 150, what = 'condition' } = {}) {
  const t0 = Date.now()
  for (;;) { let v; try { v = await fn() } catch (e) { if (!/context was destroyed|navigation|Target closed/i.test(e.message)) throw e } if (v) return v; if (Date.now() - t0 > timeout) throw new Error(`timed out waiting for ${what}`); await sleep(every) }
}

const srv = await startServer({ dists: { normal: NORMAL, kill: KILL }, current: 'normal' })
const base = `http://127.0.0.1:${srv.port}`
const control = (q) => fetch(`${base}/__e2e/state?${q}`).then((r) => r.json())
const browser = await chromium.launch({ executablePath: exe, args: launchArgs, headless: true })

async function newContext(opts = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'allow', ...opts })
  await ctx.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort())) // no external network
  return ctx
}
const cacheInfo = (page) => page.evaluate(async () => {
  const out = {}
  for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)
  return out
})
const swVersion = (page, which) => page.evaluate(async (w) => {
  const reg = await navigator.serviceWorker.getRegistration()
  const target = w === 'controller' ? navigator.serviceWorker.controller : w === 'waiting' ? reg && reg.waiting : reg && reg.active
  if (!target) return null
  return new Promise((resolve) => {
    const onMsg = (e) => { if (e.data && e.data.type === 'VERSION') { navigator.serviceWorker.removeEventListener('message', onMsg); resolve(e.data.version) } }
    navigator.serviceWorker.addEventListener('message', onMsg)
    target.postMessage({ type: 'GET_VERSION' })
    setTimeout(() => resolve('no-reply'), 3000)
  })
}, which)
const appMounted = (page) => page.waitForFunction(() => document.querySelector('#root') && document.querySelector('#root').children.length > 0, null, { timeout: 15000 })

const ctx = await newContext()
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
let v1 = null

await step('install: worker registers and activates; first load is NOT claimed (no clients.claim)', async () => {
  await page.goto(base + '/')
  await appMounted(page)
  v1 = await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.active && r.active.scriptURL))
  assert(v1 && v1.endsWith('/sw.js'), 'sw.js did not activate')
  const controller = await page.evaluate(() => navigator.serviceWorker.controller)
  assert(controller === null, 'first load should be uncontrolled (worker must not claim clients)')
  return 'active=/sw.js, controller=null on first load'
})

await step('precache is ONLY the minimal shell (no bundle, no chunks, no story JSON)', async () => {
  const info = await until(async () => { const i = await cacheInfo(page); return Object.keys(i).some((k) => k.startsWith('kando-shell-')) && i }, { what: 'shell cache' })
  const shellKey = Object.keys(info).find((k) => k.startsWith('kando-shell-'))
  const files = info[shellKey].sort()
  assert(JSON.stringify(files) === JSON.stringify(['/icons/icon-192.png', '/index.html', '/manifest.json', '/offline.html']), 'unexpected precache: ' + files.join(', '))
  const all = Object.values(info).flat()
  assert(!all.some((p) => p.startsWith('/data/') || p.startsWith('/api/')), 'story JSON or API found in cache')
  return `${shellKey}: ${files.join(' ')}`
})

await step('second load is controlled; hashed assets land in the bounded runtime cache; shell holds #root HTML', async () => {
  await page.reload(); await appMounted(page)
  assert(await page.evaluate(() => !!navigator.serviceWorker.controller), 'page not controlled after reload')
  const info = await until(async () => { const i = await cacheInfo(page); const a = Object.keys(i).find((k) => k.startsWith('kando-assets-')); return a && i[a].length > 0 && i }, { what: 'asset cache entries' })
  const assetKey = Object.keys(info).find((k) => k.startsWith('kando-assets-'))
  assert(info[assetKey].every((p) => p.startsWith('/assets/')), 'non-asset URL in asset cache: ' + info[assetKey].join(','))
  assert(info[assetKey].length <= 60, 'asset cache over limit')
  const shell = await page.evaluate(async () => { const k = (await caches.keys()).find((x) => x.startsWith('kando-shell-')); return (await (await (await caches.open(k)).match('/index.html')).text()).includes('id="root"') })
  assert(shell, 'cached shell lacks #root')
  return `${info[assetKey].length} asset entries`
})

await step('API requests are never intercepted or cached (every call reaches the network)', async () => {
  const before = (await control('')).hits['/api/ping-e2e'] || 0
  for (let i = 0; i < 3; i++) await page.evaluate(() => fetch('/api/ping-e2e', { credentials: 'include' }).then((r) => r.status))
  const after = (await control('')).hits['/api/ping-e2e'] || 0
  assert(after - before === 3, `expected 3 network hits, got ${after - before}`)
  const info = await cacheInfo(page)
  assert(!Object.values(info).flat().some((p) => p.startsWith('/api/') || p.startsWith('/storage/')), 'API/storage URL cached')
  return '3/3 requests hit the network; 0 cached'
})

await step('offline: network-first falls back to the cached shell and the app still boots', async () => {
  await page.reload(); await appMounted(page) // make sure the current page's assets are all cached
  await ctx.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await appMounted(page)
  const offlinePageShown = await page.evaluate(() => !!document.getElementById('t'))
  assert(!offlinePageShown, 'offline.html was shown although the shell + assets were cached')
  await ctx.setOffline(false)
  return 'app rendered from cached shell while offline'
})

await step('offline with assets missing: shows the localized offline page, not a broken shell', async () => {
  await page.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('kando-assets-')) await caches.delete(k) })
  await ctx.setOffline(true)
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  const title = await page.locator('#t').textContent({ timeout: 8000 })
  assert(/offline/i.test(title), 'offline page text: ' + title)
  await ctx.setOffline(false)
  return `"${title}"`
})

await step('update flow: new worker WAITS (no skipWaiting), prompt appears, accept => new version controls', async () => {
  await page.goto(base + '/'); await appMounted(page); await page.reload(); await appMounted(page)
  const oldVersion = await swVersion(page, 'controller')
  assert(oldVersion && oldVersion !== 'no-reply', 'could not read controller version')
  await control('swVersion=v2e2eupdate')
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()))
  await until(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)), { what: 'waiting worker', timeout: 20000 })
  await sleep(1500) // prove it does not activate by itself
  assert((await swVersion(page, 'waiting')) === 'v2e2eupdate', 'waiting worker has wrong version')
  assert((await swVersion(page, 'controller')) === oldVersion, 'controller changed without user consent (mid-session takeover)')
  const prompt = page.getByTestId('update-prompt')
  await prompt.waitFor({ timeout: 15000 })
  await prompt.getByRole('button', { name: 'Reload' }).click()
  await sleep(1500) // the page reloads itself once the new worker takes control
  await page.waitForLoadState('load'); await appMounted(page)
  await until(async () => (await swVersion(page, 'controller')) === 'v2e2eupdate', { what: 'new controller after accept', timeout: 15000 })
  const names = await until(async () => { const n = Object.keys(await cacheInfo(page)); return n.some((x) => x.includes('v2e2eupdate')) && n }, { what: 'new versioned cache' })
  assert(!names.some((n) => n.includes(oldVersion)), 'old versioned caches survived activation: ' + names.join(','))
  assert(names.some((n) => n.includes('v2e2eupdate')), 'new versioned cache missing')
  return `${oldVersion} -> v2e2eupdate; caches: ${names.join(', ')}`
})

await step('stale chunk: a lazy chunk that 404s after a deploy shows the translated reload prompt (not a blank page); Reload recovers', async () => {
  await control('block=PrivacyPage-')
  await page.evaluate(() => { history.pushState({}, '', '/privacy'); dispatchEvent(new PopStateEvent('popstate')) })
  const notice = page.getByTestId('stale-version-notice')
  await notice.waitFor({ timeout: 20000 })
  const text = (await notice.textContent()) || ''
  assert(/New version available/.test(text) && /Reload/.test(text), 'notice text: ' + text)
  assert((await page.locator('body').innerText()).trim().length > 0, 'blank page')
  const cached = Object.values(await cacheInfo(page)).flat()
  assert(!cached.some((p) => p.includes('PrivacyPage-')), 'the 404 chunk was cached')
  await control('unblock=PrivacyPage-')
  await notice.getByRole('button', { name: 'Reload' }).click()
  await page.waitForLoadState('load'); await appMounted(page)
  await until(() => page.evaluate(() => /privacy/i.test(document.body.innerText)), { what: 'privacy page after reload' })
  return 'prompt shown, nothing cached, reload recovered /privacy'
})

await step('iOS Safari: "Add to Home Screen" hint appears on the 3rd visit, is dismissible and stays dismissed', async () => {
  const ios = await newContext({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  })
  await ios.addInitScript(() => { if (!localStorage.getItem('kando.pwa.install.visits')) localStorage.setItem('kando.pwa.install.visits', '2') })
  const p = await ios.newPage()
  await p.goto(base + '/'); await appMounted(p)
  const banner = p.getByTestId('install-banner')
  await banner.waitFor({ timeout: 8000 })
  assert((await banner.getAttribute('data-mode')) === 'ios', 'wrong mode')
  assert(/Add to Home Screen/.test((await banner.textContent()) || ''), 'hint text missing')
  await banner.getByRole('button', { name: 'Got it' }).click()
  await p.reload(); await appMounted(p); await sleep(1200)
  assert((await p.getByTestId('install-banner').count()) === 0, 'banner returned after dismissal')
  await ios.close()
  return 'shown once, dismissal remembered'
})

await step('desktop Chromium without an install event shows no banner (no nagging)', async () => {
  const d = await newContext()
  await d.addInitScript(() => localStorage.setItem('kando.pwa.install.visits', '5'))
  const p = await d.newPage(); await p.goto(base + '/'); await appMounted(p); await sleep(1200)
  assert((await p.getByTestId('install-banner').count()) === 0, 'banner shown with no install event')
  await d.close(); return 'none'
})

await step('KILL SWITCH: deploying the kill build removes the worker and every cache, then the page loads with no worker (no reload loop)', async () => {
  await control('dist=kill&swVersion=')
  let navigations = 0
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) navigations++ })
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r && r.update()))
  await until(async () => {
    try { return await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length === 0 && (await caches.keys()).length === 0) } catch { return false }
  }, { timeout: 20000, what: 'worker unregistered and caches wiped' })
  await page.waitForLoadState('load'); await sleep(2500)
  const state = await page.evaluate(async () => ({ regs: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).length, controller: !!navigator.serviceWorker.controller }))
  assert(state.regs === 0 && state.caches === 0 && !state.controller, 'residual state: ' + JSON.stringify(state))
  const before = navigations; await sleep(3000)
  assert(navigations === before, `page kept navigating (${navigations - before} extra) => reload loop`)
  await page.reload(); await appMounted(page)
  const after = await page.evaluate(async () => ({ regs: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).length }))
  assert(after.regs === 0 && after.caches === 0, 'a fresh load re-registered a worker: ' + JSON.stringify(after))
  return `0 registrations, 0 caches, ${navigations} navigations total, stable`
})

await browser.close(); await srv.close()
console.log(`\n${results.length - failed}/${results.length} passed`)
if (errors.length) console.log('page errors seen (informational):', [...new Set(errors)].slice(0, 5))
process.exit(failed ? 1 : 0)
