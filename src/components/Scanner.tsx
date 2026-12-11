import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { BarcodeDetector } from 'barcode-detector/ponyfill'

export type OffResult = { barcode: string; name: string; brand?: string; kcal?: number; p?: number; c?: number; f?: number; image?: string; found: boolean }

export async function lookupBarcode(code: string): Promise<OffResult> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_pl,brands,nutriments,image_front_small_url`
  const res = await fetch(url)
  if (!res.ok) return { barcode: code, name: '', found: false }
  const j = await res.json()
  if (j.status !== 1 || !j.product) return { barcode: code, name: '', found: false }
  const p = j.product
  const n = p.nutriments ?? {}
  const num = (v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : typeof v === 'string' && v ? Math.round(parseFloat(v) * 10) / 10 : undefined)
  let kcal = num(n['energy-kcal_100g'])
  if (kcal === undefined && n['energy_100g']) kcal = Math.round(Number(n['energy_100g']) / 4.184)
  return {
    barcode: code, found: true,
    name: p.product_name_pl || p.product_name || '',
    brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : undefined,
    kcal, p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g),
    image: p.image_front_small_url,
  }
}

/** Live camera barcode scanner. Calls onCode once with the first EAN/UPC it reads. */
export default function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState<string | null>(null)
  const done = useRef(false)
  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let alive = true
    const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] })
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return }
        const v = video.current!
        v.srcObject = stream
        await v.play()
        const tick = async () => {
          if (!alive || done.current) return
          try {
            const codes = await detector.detect(v)
            if (codes.length && !done.current) {
              done.current = true
              navigator.vibrate?.(30)
              onCode(codes[0].rawValue)
              return
            }
          } catch { /* frame not ready */ }
          timer = window.setTimeout(tick, 180)
        }
        tick()
      } catch (e) {
        setErr(e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Brak dostępu do aparatu. Zezwól na aparat w ustawieniach przeglądarki albo wpisz kod ręcznie.'
          : 'Nie udało się włączyć aparatu. Wpisz kod ręcznie.')
      }
    })()
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [onCode])

  if (err) return <div className="empty">{err}</div>
  return (
    <div className="scanner">
      <video ref={video} playsInline muted />
      <div className="scan-frame" aria-hidden>
        <motion.i animate={{ y: [0, 118, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />
      </div>
    </div>
  )
}

/** Downscale a photo to a small JPEG data URL so it fits in the phone's database. */
export function resizePhoto(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}
