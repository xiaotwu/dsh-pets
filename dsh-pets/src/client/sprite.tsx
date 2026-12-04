/** Crisp canvas renderer for Codex-layout sprite sheets (any cell size, HiDPI aware). */
import { useEffect, useRef, useState } from 'react'
import { api, type PetRecord } from './api.ts'

/** Codex row timings (ms per frame); the final frame of each row holds a little longer. */
const ROWS: Record<string, { row: number; ms: number[] }> = {
  idle: { row: 0, ms: [280, 110, 110, 140, 140, 320] },
  'running-right': { row: 1, ms: [120, 120, 120, 120, 120, 120, 120, 220] },
  'running-left': { row: 2, ms: [120, 120, 120, 120, 120, 120, 120, 220] },
  waving: { row: 3, ms: [140, 140, 140, 280] },
  jumping: { row: 4, ms: [140, 140, 140, 140, 280] },
  failed: { row: 5, ms: [140, 140, 140, 140, 140, 140, 140, 240] },
  waiting: { row: 6, ms: [150, 150, 150, 150, 150, 260] },
  running: { row: 7, ms: [120, 120, 120, 120, 120, 220] },
  review: { row: 8, ms: [150, 150, 150, 150, 150, 280] },
}

export const reducedMotion = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

const sheets = new Map<string, Promise<HTMLImageElement>>()
function loadSheet(pet: PetRecord): Promise<HTMLImageElement> {
  const url = api.spriteUrl(pet)
  let p = sheets.get(url)
  if (p === undefined) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => { resolve(img) }
      img.onerror = () => { sheets.delete(url); reject(new Error('sprite failed to load')) }
      img.src = url
    })
    sheets.set(url, p)
  }
  return p
}

export interface SpriteProps {
  pet: PetRecord
  /** Animation state name (Codex rows). */
  animation?: string
  /** Rendered height in CSS pixels. */
  height: number
  /** Gaze angle in degrees clockwise from up; only used for v2 sheets while idle. */
  look?: number | undefined
  className?: string
}

/** Draws the current frame on a canvas at device resolution, so HD sheets stay sharp. */
export function PetSprite({ pet, animation = 'idle', height, look, className }: SpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [img, setImg] = useState<HTMLImageElement>()
  const state = useRef({ animation, look, start: performance.now() })
  if (state.current.animation !== animation) state.current = { animation, look, start: performance.now() }
  state.current.look = look

  useEffect(() => {
    let live = true
    loadSheet(pet).then((i) => { if (live) setImg(i) }).catch(() => {})
    return () => { live = false }
  }, [pet.key, pet.revision])

  const width = Math.round(height * pet.cellWidth / pet.cellHeight)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !img) return
    const dpr = globalThis.devicePixelRatio || 1
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const g = canvas.getContext('2d')!
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    const cw = img.naturalWidth / pet.columns
    const ch = img.naturalHeight / pet.rows
    let raf = 0
    let last = -1
    const draw = (now: number) => {
      const s = state.current
      let row = (ROWS[s.animation] ?? ROWS.idle!).row
      let frame = 0
      if (s.look !== undefined && pet.rows >= 11 && s.animation === 'idle') {
        const idx = Math.round(((s.look % 360) + 360) % 360 / 22.5) % 16
        row = idx < 8 ? 9 : 10
        frame = idx % 8
      } else if (!reducedMotion()) {
        const ms = (ROWS[s.animation] ?? ROWS.idle!).ms
        const total = ms.reduce((a, b) => a + b, 0)
        let t = (now - s.start) % total
        for (let i = 0; i < ms.length; i++) { if (t < ms[i]!) { frame = i; break } t -= ms[i]! }
      }
      const key = row * 16 + frame
      if (key !== last) {
        last = key
        g.clearRect(0, 0, canvas.width, canvas.height)
        g.drawImage(img, frame * cw, row * ch, cw, ch, 0, 0, canvas.width, canvas.height)
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf) }
  }, [img, width, height, pet.columns, pet.rows])

  return <canvas ref={ref} className={className} role="img" aria-label={pet.displayName} style={{ width, height, display: 'block' }} />
}

/** Codex status → animation row. */
export function animationFor(status: string): string {
  return ({ running: 'running', 'needs-input': 'waiting', ready: 'review', blocked: 'failed' } as Record<string, string>)[status] ?? 'idle'
}
