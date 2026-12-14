// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(__dirname, '../../..')

describe('Android TWA & Digital Asset Links configuration', () => {
  it('ships valid /.well-known/assetlinks.json with handle_all_urls relation', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'public/.well-known/assetlinks.json'), 'utf8')
    const data = JSON.parse(raw)
    expect(Array.isArray(data)).toBe(true)
    expect(data[0].relation).toContain('delegate_permission/common.handle_all_urls')
    expect(data[0].target.namespace).toBe('android_app')
    expect(data[0].target.package_name).toBe('com.kandojapanese.app')
    expect(Array.isArray(data[0].target.sha256_cert_fingerprints)).toBe(true)
  })

  it('ships valid twa-manifest.json pointing to production domain and verified PWA icons', () => {
    const twa = JSON.parse(fs.readFileSync(path.join(ROOT, 'twa-manifest.json'), 'utf8'))
    expect(twa.packageId).toBe('com.kandojapanese.app')
    expect(twa.host).toBe('www.kandojapanese.cyou')
    expect(twa.webManifestUrl).toBe('https://www.kandojapanese.cyou/manifest.json')
    expect(twa.iconUrl).toBe('https://www.kandojapanese.cyou/icons/icon-512.png')
    expect(twa.maskableIconUrl).toBe('https://www.kandojapanese.cyou/icons/icon-maskable-512.png')
  })

  it('configures explicit application/json header for /.well-known/assetlinks.json in vercel.json', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'))
    const rule = vercel.headers.find((h: { source: string }) => h.source === '/.well-known/assetlinks.json')
    expect(rule).toBeDefined()
    expect(rule.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'Content-Type', value: 'application/json; charset=utf-8' }),
      ]),
    )
  })
})
