import { traceBarcode } from '@/lib/scanner/barcodeOutline'

const W = 600
const H = 400
const BARS = [3, 1, 2, 1, 1, 3, 2, 2, 1, 1, 4, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 4, 1, 2, 1, 3, 1, 2]
const TOTAL = BARS.reduce((a, b) => a + b, 0)

/** White picture holding one barcode, `w` x `h`, centred at (cx, cy) and turned by `angle`. */
function picture(cx: number, cy: number, w: number, h: number, angle: number) {
  const data = new Uint8ClampedArray(W * H * 4).fill(235)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - cx
      const dy = y - cy
      const u = dx * Math.cos(angle) + dy * Math.sin(angle) + w / 2
      const v = -dx * Math.sin(angle) + dy * Math.cos(angle)
      if (u < 0 || u >= w || Math.abs(v) > h / 2) continue
      let left = (u / w) * TOTAL
      let i = 0
      while (left >= BARS[i]) left -= BARS[i++]
      if (i % 2 === 0) data.fill(20, (y * W + x) * 4, (y * W + x) * 4 + 3)
    }
  }
  return { data, width: W, height: H }
}

describe('traceBarcode', () => {
  it('finds the full height from a line near the bottom of the bars', () => {
    const o = traceBarcode(picture(300, 200, 240, 100, 0), 180, 420, 240)
    expect(Math.abs(o.cy - 200)).toBeLessThan(6)
    expect(Math.abs(o.h - 100)).toBeLessThan(10)
    expect(o.w).toBeCloseTo(240, 0)
    expect(o.angle).toBeCloseTo(0, 2)
  })

  it.each([12, -12])('follows a barcode tilted by %d degrees', (degrees) => {
    const angle = (degrees * Math.PI) / 180
    const half = 120 / Math.cos(angle)
    const o = traceBarcode(picture(300, 200, 240, 110, angle), 300 - half, 300 + half, 200)
    expect(Math.abs((o.angle * 180) / Math.PI - degrees)).toBeLessThan(3)
    expect(Math.abs(o.cx - 300)).toBeLessThan(10)
    expect(Math.abs(o.cy - 200)).toBeLessThan(10)
    expect(Math.abs(o.w - 240)).toBeLessThan(8)
  })

  it('falls back to a plain box when there is nothing to follow', () => {
    const blank = { data: new Uint8ClampedArray(W * H * 4).fill(235), width: W, height: H }
    expect(traceBarcode(blank, 100, 300, 200)).toMatchObject({ cx: 200, cy: 200, w: 200, angle: 0 })
  })
})
