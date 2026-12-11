// Minimal static server that mimics vercel.json for the PWA checks: SPA fallback for dot-less paths,
// /sw.js no-cache, /assets immutable, /api/* stubbed (401) and counted. NOT a production server.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' }

/** dists: { name: directory }. The control endpoint /__e2e/state?dist=name switches which build is "deployed". */
export function startServer({ dists, current = Object.keys(dists)[0], port = 0 }) {
  const state = { current, swVersion: null, blocked: new Set(), hits: new Map() }
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    const p = decodeURIComponent(url.pathname)
    state.hits.set(p, (state.hits.get(p) || 0) + 1)

    if (p === '/__e2e/state') { // test control channel
      const body = url.searchParams
      if (body.has('dist')) state.current = body.get('dist')
      if (body.has('swVersion')) state.swVersion = body.get('swVersion')
      if (body.has('block')) state.blocked.add(body.get('block'))
      if (body.has('unblock')) state.blocked.delete(body.get('unblock'))
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ dist: state.current, swVersion: state.swVersion, blocked: [...state.blocked], hits: Object.fromEntries(state.hits) }))
    }
    if ([...state.blocked].some((b) => p.includes(b))) { res.writeHead(404); return res.end('blocked by e2e') }
    if (p.startsWith('/api/') || p.startsWith('/storage/')) {
      res.writeHead(401, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify({ error: { message: 'e2e stub', code: 'UNAUTHENTICATED' } }))
    }
    const dist = dists[state.current]
    if (p === '/sw.js') {
      let src = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8')
      if (state.swVersion && !src.includes('KILL-SWITCH')) src = src.replace(/var VERSION = '[^']*'/, `var VERSION = '${state.swVersion}'`)
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-cache, no-store, must-revalidate' })
      return res.end(src)
    }
    let file = path.join(dist, p)
    const last = p.split('/').pop()
    const isFile = fs.existsSync(file) && fs.statSync(file).isFile()
    if (!isFile) {
      if (last.includes('.') || p.startsWith('/assets/')) { res.writeHead(404); return res.end('not found') } // vercel: no SPA fallback for dotted/asset paths
      file = path.join(dist, 'index.html') // SPA fallback
    }
    const ext = path.extname(file)
    const headers = { 'content-type': TYPES[ext] || 'application/octet-stream' }
    headers['cache-control'] = p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate'
    res.writeHead(200, headers)
    fs.createReadStream(file).pipe(res)
  })
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, state, port: server.address().port, close: () => new Promise((r) => server.close(r)) })))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dist = path.resolve(process.argv[2] || 'dist')
  const s = await startServer({ dists: { normal: dist }, port: Number(process.argv[3]) || 4173 })
  console.log(`serving ${dist} on http://127.0.0.1:${s.port}`)
}
