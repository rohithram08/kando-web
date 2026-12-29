import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'

/**
 * G2 PWA: stamps public/sw.js with a build version (hash of the built index.html + the worker source) so its
 * cache names change whenever the app or the worker changes. With PWA_KILL_SWITCH=1 the emergency kill worker
 * (public/sw-kill.js) is written to dist/sw.js instead, so a redeploy with that env var neutralises every
 * installed worker. See docs/pwa-and-store-wrapper.md.
 */
function kandoServiceWorker() {
  let outDir = 'dist'
  return {
    name: 'kando-service-worker',
    apply: 'build',
    // Kill build: ALSO compile the app with the PWA flag off. Otherwise every page load would re-register the
    // kill worker, which unregisters itself and reloads the page, i.e. an endless reload loop.
    config() {
      if (process.env.PWA_KILL_SWITCH === '1') {
        return { define: { 'import.meta.env.VITE_PWA_ENABLED': JSON.stringify('false') } }
      }
      return undefined
    },
    configResolved(cfg) { outDir = path.resolve(cfg.root, cfg.build.outDir) },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js')
      const killPath = path.join(outDir, 'sw-kill.js')
      if (!fs.existsSync(swPath)) return
      if (process.env.PWA_KILL_SWITCH === '1') {
        fs.copyFileSync(killPath, swPath)
        console.warn('[kando-service-worker] PWA_KILL_SWITCH=1: dist/sw.js is the KILL-SWITCH worker')
        return
      }
      const src = fs.readFileSync(swPath, 'utf8')
      const indexHtml = fs.existsSync(path.join(outDir, 'index.html'))
        ? fs.readFileSync(path.join(outDir, 'index.html'), 'utf8') : ''
      const version = crypto.createHash('sha256').update(indexHtml).update(src).digest('hex').slice(0, 12)
      fs.writeFileSync(swPath, src.replace(/__SW_VERSION__/g, version))
    },
  }
}

export default defineConfig(({ mode }) => {
  // Dev-proxy target comes from env (VITE_DEV_API_TARGET) instead of a baked-in port.
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_DEV_API_TARGET || 'http://localhost:3001'
  const devPort = Number(env.VITE_DEV_PORT) || 3000

  return {
  plugins: [react(), kandoServiceWorker(), {
    name: 'early-session',
    apply: 'build',
    transformIndexHtml(_html, ctx) {
      // Vite exposes the final hashed filenames after Rollup chunk generation.
      const dashboard = Object.values(ctx.bundle || {}).find(entry =>
        entry.type === 'chunk' && entry.facadeModuleId?.endsWith('/components/dashboard/Dashboard.jsx'))
      const preload = dashboard ? '/' + dashboard.fileName : ''
      if (env.VITE_API_URL && env.VITE_API_URL !== '/api') return []
      return [{ tag: 'script', attrs: { 'data-dashboard': preload }, injectTo: 'head-prepend', children: `
        try {
          if (['/', '/dashboard', '/progress'].includes(location.pathname) && document.cookie.split(';').some(c => c.trim() === 'kando_session=1')) {
            const dashboardUrl = document.currentScript.dataset.dashboard
            if (dashboardUrl) {
              const link = document.createElement('link')
              link.rel = 'modulepreload'
              link.crossOrigin = 'anonymous'
              link.href = dashboardUrl
              document.head.appendChild(link)
            }
            performance.mark('session-start')
            window.kandoStartup = fetch('/api/auth/bootstrap', {
              credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000)
            }).then(async res => {
              if (!res.ok) return null
              const { user, progress } = await res.json()
              performance.mark('session-response')
              return { user, progress, id: res.headers.get('x-request-id') }
            })
              .catch(() => null)
          }
        } catch {}
      ` }]
    },
  }],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages':      path.resolve(__dirname, './src/pages'),
      '@store':      path.resolve(__dirname, './src/store'),
      '@hooks':      path.resolve(__dirname, './src/hooks'),
      '@data':       path.resolve(__dirname, './src/data'),
      '@utils':      path.resolve(__dirname, './src/utils'),
      '@assets':     path.resolve(__dirname, './src/assets'),
    },
  },

  server: {
    port: devPort,
    open: true,
    cors: true,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        secure: false,
      },
      // Uploaded avatars were being requested from the Vite server itself
      // (→ index.html → broken image). Forward legacy "/storage/…" URLs too.
      '/storage': {
        target: apiTarget,
        changeOrigin: true,
        secure: false,
      },
    },
  },

  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react:   ['react', 'react-dom'],
          router:  ['react-router-dom'],
          query:   ['@tanstack/react-query'],
          zustand: ['zustand'],
          three:   ['three', '@pixiv/three-vrm'],
          charts:  ['recharts'],
        },
      },
    },
  },
}
})
