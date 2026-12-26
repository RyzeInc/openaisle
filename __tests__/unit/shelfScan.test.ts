import { displayRectToVideo, videoRectToDisplay, shelfCropFromBarcode } from '@/lib/scanner/focusBox'
import { pickCloseFocusCamera } from '@/lib/scanner/rearCamera'
import { ShelfLabelCache } from '@/lib/scanner/labelCache'
import { matchReceiptItem } from '@/lib/receipt/productMatcher'
import type { ReceiptItem } from '@/lib/receipt/types'
import { receiptUnitPrice } from '@/lib/receipt/receiptPrice'
import { expandUpcE, validateBarcode } from '@/lib/barcodeUtils'
import { BarcodeFormat } from '@zxing/library'
import type { ShelfLabelData } from '@/lib/scanner/types'

describe('focus box geometry', () => {
  // iPhone 13 Pro Max screen, full-HD portrait camera frame.
  const display = { w: 428, h: 926 }
  const video = { w: 1080, h: 1920 }

  it('maps the on-screen box to the camera frame and back', () => {
    const box = { x: 54, y: 400, w: 320, h: 128 }
    const back = videoRectToDisplay(displayRectToVideo(box, display, video), display, video)
    expect(back.x).toBeCloseTo(box.x)
    expect(back.y).toBeCloseTo(box.y)
    expect(back.w).toBeCloseTo(box.w)
    expect(back.h).toBeCloseTo(box.h)
  })

  it('accounts for the sides of the frame the screen crops off', () => {
    const left = displayRectToVideo({ x: 0, y: 0, w: 1, h: 1 }, display, video)
    expect(left.x).toBeGreaterThan(90)
    expect(left.y).toBeCloseTo(0)
  })

  it('takes in the tag and the product above it, using a barcode with no height', () => {
    const crop = shelfCropFromBarcode({ x: 440, y: 1100, w: 200, h: 0 }, video)
    expect(crop).toEqual({ x: 40, y: 400, w: 1000, h: 1000 })
  })

  it('stays inside the frame', () => {
    const crop = shelfCropFromBarcode({ x: 0, y: 1900, w: 500, h: 0 }, video)
    expect(crop.x).toBe(0)
    expect(crop.x + crop.w).toBeLessThanOrEqual(video.w)
    expect(crop.y + crop.h).toBeLessThanOrEqual(video.h)
  })
})

describe('rear camera choice', () => {
  const cam = (label: string) => ({ kind: 'videoinput' as const, label, deviceId: label })

  it('picks the lens-switching camera on Pro iPhones', () => {
    const devices = ['Front Camera', 'Back Camera', 'Back Dual Wide Camera', 'Back Triple Camera'].map(cam)
    expect(pickCloseFocusCamera(devices)).toBe('Back Triple Camera')
  })

  it('leaves other phones on their default', () => {
    expect(pickCloseFocusCamera([cam('camera2 0, facing back'), cam('Front Camera')])).toBeNull()
  })
})

describe('shelf label cache', () => {
  it('never hands one product the price of another', () => {
    const cache = new ShelfLabelCache()
    const image = { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4).fill(200) } as unknown as ImageData
    cache.set(image, '016000124799', { displayPrice: 5.49 } as ShelfLabelData)
    expect(cache.get(image, '016000124799')?.label.displayPrice).toBe(5.49)
    expect(cache.get(image, '038000138416')).toBeNull()
  })
})

describe('short barcodes on cans', () => {
  it.each([
    ['04252614', '042100005264'],
    ['01234565', '012345000065'],
    ['04963406', '049000006346'],
  ])('expands %s to %s with a valid check digit', (short, full) => {
    expect(expandUpcE(short)).toBe(full)
    expect(validateBarcode(full).checkDigitValid).toBe(true)
  })

  it('matches the format number the scanner checks for', () => {
    expect(BarcodeFormat.UPC_E).toBe(15)
  })
})

describe('receiptUnitPrice', () => {
  const line = (over: object) => ({ totalPrice: 7, unitPrice: null, quantity: 1, rawText: '', ...over })

  it('saves the price of one when several were bought', () => {
    expect(receiptUnitPrice(line({ quantity: 2 }))).toEqual({ priceCents: 350, priceBasis: 'each' })
  })

  it('saves weighed items per pound', () => {
    const item = line({ totalPrice: 3.68, unitPrice: 2.99, quantity: 1.23, rawText: 'BANANAS 1.23 lb @ 2.99/lb' })
    expect(receiptUnitPrice(item)).toEqual({ priceCents: 299, priceBasis: 'lb' })
  })

  it('keeps a packaged weight as a price for the package', () => {
    expect(receiptUnitPrice(line({ rawText: 'SUGAR 4 LB' }))).toEqual({ priceCents: 700, priceBasis: 'each' })
  })

  it('counts several packages that have a weight in their name', () => {
    const item = line({ quantity: 2, unitPrice: 3.5, rawText: 'SUGAR 4 LB' })
    expect(receiptUnitPrice(item)).toEqual({ priceCents: 350, priceBasis: 'each' })
  })

  it('ignores refunds and coupons', () => {
    expect(receiptUnitPrice(line({ totalPrice: -1.5 }))).toBeNull()
  })
})

describe('receipt lines with a printed barcode', () => {
  const realFetch = global.fetch
  afterEach(() => { global.fetch = realFetch })

  it('keeps the printed barcode instead of searching by name', async () => {
    const urls: string[] = []
    global.fetch = (async (url: string) => {
      urls.push(String(url))
      return { ok: false, status: 404, json: async () => ({ status: 0 }), text: async () => '' }
    }) as unknown as typeof fetch
    const item = {
      rawText: 'CHEERIOS', productName: 'Cheerios',
      matchedProduct: { upc: '016000124790', name: 'Cheerios' },
    } as ReceiptItem
    const match = await matchReceiptItem(item)
    expect(match.matchedProduct?.upc).toBe('0016000124790')
    expect(match.matchMethod).toBe('upc_receipt')
    expect(urls.some((u) => u.includes('search'))).toBe(false)
  })
})
