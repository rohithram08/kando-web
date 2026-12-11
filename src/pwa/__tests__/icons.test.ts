// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const ROOT = path.resolve(__dirname, '../../..')

/** Minimal 8-bit, non-interlaced PNG decoder (RGB / RGBA) so the test needs no image dependency. */
function decodePng(file: string) {
  const buf = fs.readFileSync(file)
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  let off = 8
  let w = 0, h = 0, colorType = 0
  const idat: Buffer[] = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.subarray(off + 4, off + 8).toString('ascii')
    const data = buf.subarray(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4)
      expect(data[8]).toBe(8) // bit depth
      colorType = data[9]
      expect(data[12]).toBe(0) // not interlaced
    } else if (type === 'IDAT') idat.push(data)
    off += 12 + len
  }
  const ch = colorType === 6 ? 4 : colorType === 2 ? 3 : 0
  expect(ch).toBeGreaterThan(0)
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = w * ch
  const px = Buffer.alloc(h * stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0
      const b = y > 0 ? px[(y - 1) * stride + x] : 0
      const c = x >= ch && y > 0 ? px[(y - 1) * stride + x - ch] : 0
      let v = line[x]
      if (f === 1) v += a
      else if (f === 2) v += b
      else if (f === 3) v += (a + b) >> 1
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      px[y * stride + x] = v & 255
    }
  }
  return { w, h, ch, px }
}

const pixel = (img: ReturnType<typeof decodePng>, x: number, y: number) => {
  const i = (y * img.w + x) * img.ch
  return { r: img.px[i], g: img.px[i + 1], b: img.px[i + 2], a: img.ch === 4 ? img.px[i + 3] : 255 }
}

describe('PWA icons (G2)', () => {
  it('manifest lists 192, 512 (any) and 512 maskable PNGs that exist with the declared size', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.json'), 'utf8'))
    const byKey = (size: string, purpose: string) =>
      manifest.icons.find((i: { sizes: string; purpose: string }) => i.sizes === size && i.purpose === purpose)
    for (const [size, purpose] of [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]) {
      const icon = byKey(size, purpose)
      expect(icon, `${size} ${purpose}`).toBeTruthy()
      expect(icon.type).toBe('image/png')
      const img = decodePng(path.join(ROOT, 'public', icon.src))
      expect(`${img.w}x${img.h}`).toBe(size)
    }
    // the old combined "any maskable" SVG entry must be gone (it defeats safe-zone checks)
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose.includes('any') && i.purpose.includes('maskable'))).toBe(false)
  })

  it('maskable icon: opaque full-bleed background and all glyph pixels inside the 80% safe-zone circle', () => {
    const img = decodePng(path.join(ROOT, 'public/icons/icon-maskable-512.png'))
    const bg = pixel(img, 0, 0)
    for (const [x, y] of [[0, 0], [511, 0], [0, 511], [511, 511]]) {
      const p = pixel(img, x, y)
      expect(p.a).toBe(255)
      expect([p.r, p.g, p.b]).toEqual([bg.r, bg.g, bg.b])
    }
    const cx = img.w / 2, cy = img.h / 2
    const safeRadius = 0.4 * img.w // W3C maskable safe zone: circle of 80% diameter
    let glyph = 0, maxDist = 0
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      const p = pixel(img, x, y)
      const differs = Math.abs(p.r - bg.r) + Math.abs(p.g - bg.g) + Math.abs(p.b - bg.b) > 24
      if (!differs) continue
      glyph++
      maxDist = Math.max(maxDist, Math.hypot(x + 0.5 - cx, y + 0.5 - cy))
    }
    expect(glyph).toBeGreaterThan(5000) // the glyph is actually there
    expect(maxDist).toBeLessThanOrEqual(safeRadius)
  })

  it('"any" icons have transparent corners (rounded tile) and the apple-touch icon is opaque', () => {
    expect(pixel(decodePng(path.join(ROOT, 'public/icons/icon-512.png')), 0, 0).a).toBe(0)
    const apple = decodePng(path.join(ROOT, 'public/icons/apple-touch-icon-180.png'))
    expect([apple.w, apple.h, apple.ch]).toEqual([180, 180, 3])
  })

  it('does not reference the slime mascot artwork as an install icon', () => {
    const manifest = fs.readFileSync(path.join(ROOT, 'public/manifest.json'), 'utf8')
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    expect(manifest).not.toMatch(/favicon\.svg/)
    expect(html).toMatch(/rel="apple-touch-icon" href="\/icons\/apple-touch-icon-180\.png"/)
  })
})
