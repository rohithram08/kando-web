// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

const ROOT = path.resolve(__dirname, '../../..')
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'))

const PROD_HOSTS = ['kandojapanese.cyou', 'www.kandojapanese.cyou']
const STAGING_HOSTS = ['staging.kandojapanese.cyou', 'kando-japanese-staging.vercel.app', 'kando-japanese-git-security-checkpoint-a.vercel.app']
const PROD_API = 'https://kando-japanese-api.vercel.app'
const STAGING_API = 'https://kando-japanese-api-staging.vercel.app'

/** Resolve like Vercel for the two proxy rules we care about: first matching rewrite wins. */
function resolveRewrite(host: string, pathname: string): string | null {
  for (const r of cfg.rewrites as Array<{ source: string; destination: string; has?: Array<{ type: string; value: string }> }>) {
    const m = r.source.match(/^\/(api|storage)\/:path\*$/)
    if (m) {
      if (!pathname.startsWith(`/${m[1]}/`)) continue
      const hostRule = r.has?.find((h) => h.type === 'host')
      if (hostRule && !new RegExp(hostRule.value).test(host)) continue
      return r.destination.replace(':path*', pathname.slice(m[0].indexOf(':') ))
    }
    // SPA fallback (raw regex source)
    if (new RegExp('^' + r.source + '$').test(pathname)) return r.destination
  }
  return null
}

describe('vercel.json staging/prod hostnames and rewrites are unaffected by G2 (G1 snapshot)', () => {
  it('redirect from the vercel.app alias to www is unchanged', () => {
    expect(cfg.redirects).toEqual([
      { source: '/:path*', has: [{ type: 'host', value: 'kandojapanese.vercel.app' }], destination: 'https://www.kandojapanese.cyou/:path*', permanent: true },
    ])
  })

  it('the proxy rewrites (host regexes + destinations) are unchanged and in the same order', () => {
    const proxies = cfg.rewrites.slice(0, 4)
    const prodHost = '^(www\\.)?kandojapanese\\.cyou$'
    const stagingHost = '^(staging\\.kandojapanese\\.cyou|kando-japanese-staging\\.vercel\\.app|kando-japanese-git-security-checkpoint-a\\.vercel\\.app)$'
    expect(proxies).toEqual([
      { source: '/api/:path*', has: [{ type: 'host', value: prodHost }], destination: `${PROD_API}/api/:path*` },
      { source: '/storage/:path*', has: [{ type: 'host', value: prodHost }], destination: `${PROD_API}/storage/:path*` },
      { source: '/api/:path*', has: [{ type: 'host', value: stagingHost }], destination: `${STAGING_API}/api/:path*` },
      { source: '/storage/:path*', has: [{ type: 'host', value: stagingHost }], destination: `${STAGING_API}/storage/:path*` },
    ])
    expect(cfg.rewrites).toHaveLength(5)
  })

  it.each(PROD_HOSTS)('prod host %s still proxies /api and /storage to the PROD api', (h) => {
    expect(resolveRewrite(h, '/api/auth/me')).toBe(`${PROD_API}/api/auth/me`)
    expect(resolveRewrite(h, '/storage/avatars/a.png')).toBe(`${PROD_API}/storage/avatars/a.png`)
  })

  it.each(STAGING_HOSTS)('staging host %s still proxies /api and /storage to the STAGING api', (h) => {
    expect(resolveRewrite(h, '/api/ai/koe-lab/consent')).toBe(`${STAGING_API}/api/ai/koe-lab/consent`)
    expect(resolveRewrite(h, '/storage/avatars/a.png')).toBe(`${STAGING_API}/storage/avatars/a.png`)
  })

  it('the SPA fallback serves index.html for routes but NOT for the worker, offline page, manifest, icons or assets', () => {
    for (const p of ['/', '/kanji', '/koe-lab/practice', '/some/deep/route']) expect(resolveRewrite('staging.kandojapanese.cyou', p)).toBe('/index.html')
    for (const p of ['/sw.js', '/sw-kill.js', '/offline.html', '/manifest.json', '/icons/icon-192.png', '/icons/icon-maskable-512.png', '/assets/index-abc.js']) {
      expect(resolveRewrite('staging.kandojapanese.cyou', p), p).toBeNull()
    }
  })

  it('the worker never treats as an SPA route anything the SPA fallback would not also serve as index.html', () => {
    const swSrc = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8')
    const sb: any = { self: { addEventListener() {}, location: { origin: 'https://x' } }, URL, Promise, Response, Request, Headers, caches: {}, fetch() {} }
    vm.runInNewContext(swSrc, sb)
    const spaRegex = new RegExp('^' + cfg.rewrites[4].source + '$')
    for (const p of ['/', '/kanji', '/a/b/c', '/sw.js', '/offline.html', '/google6f67dc6143af23a1.html', '/api/x', '/storage/x', '/assets/a.js', '/data/x', '/robots.txt']) {
      if (sb.self.kandoSwPolicy.isSpaNavigationPath(p)) expect(spaRegex.test(p), p).toBe(true)
    }
  })
})

describe('vercel.json /sw.js header rules', () => {
  const headersFor = (p: string) => {
    // Vercel applies every matching rule; later rules win for the same key (sw rules are last on purpose).
    const out: Record<string, string> = {}
    for (const rule of cfg.headers as Array<{ source: string; headers: Array<{ key: string; value: string }> }>) {
      const re = new RegExp('^' + rule.source.replace(/\(\.\*\)/g, '.*') + '$')
      if (re.test(p)) for (const h of rule.headers) out[h.key] = h.value
    }
    return out
  }

  it('/sw.js and /sw-kill.js are never cached by the HTTP cache and are served as JavaScript', () => {
    for (const p of ['/sw.js', '/sw-kill.js']) {
      const h = headersFor(p)
      expect(h['Cache-Control']).toContain('no-cache')
      expect(h['Cache-Control']).toContain('must-revalidate')
      expect(h['Cache-Control']).not.toMatch(/max-age=[1-9]/)
      expect(h['Content-Type']).toMatch(/javascript/)
    }
    expect(headersFor('/sw.js')['Service-Worker-Allowed']).toBe('/')
  })

  it('sw rules come AFTER the catch-all so they win', () => {
    const idx = (s: string) => cfg.headers.findIndex((r: { source: string }) => r.source === s)
    expect(idx('/sw.js')).toBeGreaterThan(idx('/((?!api/|storage/).*)'))
    expect(idx('/sw-kill.js')).toBeGreaterThan(idx('/((?!api/|storage/).*)'))
  })

  it.each(['/assets/index-Ra_2-zX9.js', '/assets/vendor-Abcdef12.css', '/data/reading/v1/n5.json'])('keeps %s immutable after all rules', p => {
    expect(headersFor(p)['Cache-Control']).toBe('public, max-age=31536000, immutable')
  })

  it.each(['/', '/dashboard', '/index.html', '/assets/plain.js', '/assets/site-notfingerprinted.js', '/data/reading/latest/a.json'])('revalidates %s', p => {
    expect(headersFor(p)['Cache-Control']).toBe('public, max-age=0, must-revalidate')
  })

  it.each(['/api/auth/me', '/storage/private'])('leaves %s to the upstream', p => {
    expect(headersFor(p)['Cache-Control']).toBeUndefined()
  })

  it('allows blob: GLB texture fetches in connect-src and wasm-unsafe-eval in script-src', () => {
    const csp = headersFor('/sensei')['Content-Security-Policy']
    expect(csp).toContain("connect-src 'self' blob:")
    expect(csp).toContain("'wasm-unsafe-eval'")
    expect(csp).toContain("default-src 'self'")
  })
})
