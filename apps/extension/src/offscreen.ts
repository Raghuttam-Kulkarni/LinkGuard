/**
 * LinkGuard Local — offscreen document for QR decoding.
 *
 * Runs in an offscreen document so it has access to the DOM/HTML5 canvas,
 * which Manifest V3 service workers lack. Receives an image URL from the
 * background service worker, draws the image to a canvas, decodes any QR code
 * with jsqr (100% client-side), and posts the decoded data back to the
 * background worker.
 */

import jsQR from 'jsqr'

const port = chrome.runtime.connect({ name: 'linkguard-offscreen' })

// Tell the background worker this offscreen document is ready to receive work.
port.postMessage({ type: 'ready' })

port.onMessage.addListener(async (msg: { type: string; imageUrl?: string }) => {
  if (msg.type !== 'decode-qr' || !msg.imageUrl) return
  await decodeQrImage(msg.imageUrl)
})

/** Load an image from a URL into an HTMLImageElement. */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`))
    img.src = url
  })
}

/** Decode a QR code from an image URL on an HTML5 canvas. */
async function decodeQrImage(imageUrl: string): Promise<void> {
  try {
    const img = await loadImage(imageUrl)

    const canvas = document.getElementById('qr-canvas') as HTMLCanvasElement
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      void port.postMessage({ type: 'qr-decoded', data: null, error: 'no 2d canvas context' })
      return
    }

    ctx.drawImage(img, 0, 0)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

    const result = jsQR(imageData.data, canvas.width, canvas.height)
    void port.postMessage({ type: 'qr-decoded', data: result?.data ?? null })
  } catch (err) {
    void port.postMessage({
      type: 'qr-decoded',
      data: null,
      error: err instanceof Error ? err.message : String(err),
    })
  }
}
