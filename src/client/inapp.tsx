/**
 * In-app pet: the "app only" display mode (and the fallback where the native floating window is
 * unavailable). Mirrors the floating window: status bubble, hover controls, Quick Chat, thread list,
 * drag to move, click to react, gaze that follows the pointer, reduced-motion aware.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { strings } from './i18n.ts'
import { Capsule } from './capsule.tsx'
import { Fit } from './fit.tsx'
import { animationFor, PetSprite } from './sprite.tsx'
import { set, useStore } from './store.ts'

export interface AppPetActions {
  openThread: (id: string) => void
  newChat: (text: string) => Promise<void>
}

const POS_KEY = 'dsh-pets:position-v2'
const PANEL_W = 264
const EDGE = 8
interface Pos { right: number; bottom: number }

/**
 * A layer centred on the pet. It only slides sideways (by the minimum amount) when it would
 * otherwise leave the window, so it stays directly above or below the pet whenever possible.
 */
function Centered({ className, children }: { className: string; children: React.ReactNode }) {
  return <div className={className} style={{ transform: 'translateX(-50%)' }}>{children}</div>
}

/** Keep the pet's own box inside the window; transparent sprite margins may overhang a little. */
function clampPos(p: Pos, w: number, h: number): Pos {
  return {
    right: Math.min(Math.max(-w * 0.06, p.right), globalThis.innerWidth - w * 0.94),
    bottom: Math.min(Math.max(-h * 0.04, p.bottom), globalThis.innerHeight - h),
  }
}

/** The saved position, or undefined for the default one. */
function loadPos(): Pos | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(POS_KEY) ?? '') as Pos
    if (Number.isFinite(v.right) && Number.isFinite(v.bottom)) return v
  } catch { /* default */ }
  return undefined
}

/**
 * Bottom right, but far enough from the edge that a panel (264px) fits centred over the pet, so the
 * pet and its toolbar sit under the middle of the panel. Panels only slide sideways when the pet is
 * dragged closer to an edge than that.
 */
function defaultPos(petW: number): Pos {
  return { right: Math.max(28, Math.round(PANEL_W / 2 + EDGE - petW / 2)), bottom: 96 }
}

/** Request from outside (shortcut / Mini) to open Quick Chat. */
const quickChatListeners = new Set<() => void>()
export function requestQuickChat(): void {
  for (const l of quickChatListeners) l()
}

export function AppPet({ actions }: { actions: AppPetActions }) {
  const t = strings()
  const state = useStore(s => s.state)
  const threads = useStore(s => s.threads)
  const live = useStore(s => s.live)
  const [pos, setPos] = useState<Pos | undefined>(loadPos)
  const [hover, setHover] = useState(false)
  // Hover is judged by geometry, not by enter/leave pairs alone: a fast jump can deliver mouseleave
  // without a matching mouseenter, and an inactive window gets spurious "left the window" leaves
  // while the pointer is still over the pet. The hover area is the box around the pet and every
  // floating layer (gaps included); leaving it hides the controls after a short grace period.
  const rootRef = useRef<HTMLDivElement>(null)
  const hoverOff = useRef<ReturnType<typeof setTimeout>>()
  const within = (x: number, y: number): boolean => {
    const root = rootRef.current
    if (!root) return false
    let { left, top, right, bottom } = root.getBoundingClientRect()
    for (const el of root.querySelectorAll('.dsh-pets-fit > *, .dsh-pets-float-top > *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      left = Math.min(left, r.left); top = Math.min(top, r.top); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom)
    }
    const m = 10
    return x >= left - m && x <= right + m && y >= top - m && y <= bottom + m
  }
  const enter = () => { if (hoverOff.current) { clearTimeout(hoverOff.current); hoverOff.current = undefined } setHover(true) }
  const scheduleLeave = () => { if (!hoverOff.current) hoverOff.current = setTimeout(() => { hoverOff.current = undefined; setHover(false) }, 500) }
  const leave = (e: React.MouseEvent) => { if (!within(e.clientX, e.clientY)) scheduleLeave() }
  // While hovered, follow the pointer anywhere in the window to tell when it really leaves.
  useEffect(() => {
    if (!hover) return
    const onMove = (e: PointerEvent) => { if (within(e.clientX, e.clientY)) enter(); else scheduleLeave() }
    globalThis.addEventListener('pointermove', onMove)
    return () => { globalThis.removeEventListener('pointermove', onMove) }
  }, [hover])
  useEffect(() => () => { clearTimeout(hoverOff.current) }, [])
  const [chat, setChat] = useState(false)
  const [tray, setTray] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [oneShot, setOneShot] = useState<string>()
  const [look, setLook] = useState<number>()
  const [menu, setMenu] = useState<{ x: number; y: number }>()
  const petRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; y: number; start: Pos; moved: boolean }>()
  const lastStatus = useRef<string>('idle')

  const visible = state !== undefined && state.settings.visible && (state.settings.display === 'app' || !state.miniSupported)
  const pet = state?.pets.find(p => p.key === state.settings.petKey)
  const status = threads[0]?.status ?? 'idle'

  const play = (name: string, ms: number) => {
    setOneShot(name)
    globalThis.setTimeout(() => { setOneShot(cur => (cur === name ? undefined : cur)) }, ms)
  }

  // Greet when shown; celebrate when a thread becomes ready.
  useEffect(() => { if (visible) play('waving', 1500) }, [visible])
  useEffect(() => {
    if (status === 'ready' && lastStatus.current !== 'ready') play('jumping', 1200)
    lastStatus.current = status
  }, [status])

  // Quick Chat requests from the global shortcut.
  useEffect(() => {
    const open = () => { setChat(true); setTray(false); globalThis.setTimeout(() => inputRef.current?.focus(), 30) }
    quickChatListeners.add(open)
    return () => { quickChatListeners.delete(open) }
  }, [])

  // Gaze follows the pointer while idle (v2 sheets).
  useEffect(() => {
    if (!visible || !pet || pet.rows < 11) return
    const onMove = (e: PointerEvent) => {
      const el = petRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.4)
      const d = Math.hypot(dx, dy)
      setLook(d > r.height * 0.55 && d < 700 ? (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360 : undefined)
    }
    globalThis.addEventListener('pointermove', onMove)
    return () => { globalThis.removeEventListener('pointermove', onMove) }
  }, [visible, pet?.key, pet?.rows])

  if (!visible || state === undefined) return null
  const scale = state.settings.scale
  const petH = pet ? Math.round(132 * scale) : 40
  const petW = pet ? Math.round(petH * pet.cellWidth / pet.cellHeight) : 132
  const at = clampPos(pos ?? defaultPos(petW), petW, petH)
  // Panels open below the pet, or above it when the pet sits near the bottom. Everything stays centred on the pet.
  const below = at.bottom > 240
  const animation = oneShot ?? animationFor(status)
  const showControls = !pet || hover || chat || tray
  // ⌃ is attached to the right of the bar, or to the left when the pet is close to the window's right edge.
  const extendLeft = at.right + petW / 2 < 92

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    drag.current = { x: e.clientX, y: e.clientY, start: at, moved: false }
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    setPos(clampPos({ right: d.start.right - dx, bottom: d.start.bottom - dy }, petW, petH))
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = undefined
    if (!d) return
    if (d.moved) { localStorage.setItem(POS_KEY, JSON.stringify(at)); return }
    play('jumping', 900)
    setTray(v => !v)
    setChat(false)
  }

  const send = async () => {
    const value = text.trim()
    if (!value || sending) return
    setSending(true)
    try {
      await actions.newChat(value)
      setText('')
      setChat(false)
      setTray(true)
      play('waving', 1300)
    } finally { setSending(false) }
  }

  const hide = () => {
    setMenu(undefined)
    void api.settings({ visible: false }).then(r => {
      if (state) set({ state: { ...state, settings: r.settings } })
    })
  }

  const top = threads[0]
  const capsule = top && (
    <Capsule status={top.status} title={top.title} live={live[top.id]} more={threads.length - 1}
      onOpen={() => { actions.openThread(top.id) }} onMore={() => { setTray(true); setChat(false) }} />
  )

  return (
    <div ref={rootRef} className="dsh-pets-app" style={{ right: at.right, bottom: at.bottom, width: petW, height: petH }}
      onMouseEnter={enter} onMouseOver={enter} onMouseMove={enter} onMouseLeave={leave}>
      {status !== 'idle' && below && threads[0] && (
        <Centered className="dsh-pets-float-top">{capsule}</Centered>
      )}
      {pet && (
        <div ref={petRef} className="dsh-pets-app-pet" title={pet.displayName}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
          onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }) }}>
          <PetSprite pet={pet} animation={animation} height={Math.round(132 * scale)} look={oneShot ? undefined : look} />
        </div>
      )}
      <Centered className={`dsh-pets-stack ${below ? 'below' : 'above'}`}>
      <Fit><div className={`dsh-pets-controls${showControls ? ' show' : ''}${extendLeft ? ' left' : ''}`} role="toolbar" aria-label={t.title}>
        <button type="button" title={t.newChat} aria-pressed={chat}
          onClick={() => { setChat(v => !v); setTray(false); globalThis.setTimeout(() => inputRef.current?.focus(), 30) }}>
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M21 3 3 10.4l7.2 3.1M21 3l-7.4 18-3.4-7.5M21 3 10.2 13.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" title={t.threads} aria-pressed={tray} onClick={() => { setTray(v => !v); setChat(false) }}>
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {status !== 'idle' && <span className={`dsh-pets-badge s-${status}`} />}
        </button>
        {(chat || tray) && (
          <button type="button" className="dsh-pets-collapse" title={t.collapse} onClick={() => { setChat(false); setTray(false) }}>
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d={below ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
      </div></Fit>
      {/* Above the pet the stack runs bottom-up: toolbar right above the pet, then the capsule, then the panels. */}
      {status !== 'idle' && !below && threads[0] && capsule}
      {chat && (
        <Fit><form className="dsh-pets-card-glass dsh-pets-chat" onSubmit={(e) => { e.preventDefault(); void send() }}>
          <input ref={inputRef} value={text} placeholder={t.placeholder} disabled={sending}
            onChange={(e) => { setText(e.target.value) }}
            onKeyDown={(e) => { if (e.key === 'Escape') setChat(false) }} />
          <button type="submit" disabled={!text.trim() || sending} aria-label={t.send}>
            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form></Fit>
      )}
      {tray && (
        <Fit><div className="dsh-pets-card-glass dsh-pets-tray">
          <div className="dsh-pets-tray-head">{t.threads}</div>
          {threads.length === 0 && <div className="dsh-pets-tray-empty">{t.noThreads}</div>}
          {threads.slice(0, 6).map(th => (
            <button type="button" key={th.id} className="dsh-pets-tray-row" onClick={() => { actions.openThread(th.id); setTray(false) }}>
              <span className={`dsh-pets-dot s-${th.status}`} />
              <span className="dsh-pets-tray-title">{th.title}</span>
              <span className="dsh-pets-tray-status">{t.status[th.status]}</span>
            </button>
          ))}
        </div></Fit>
      )}
      </Centered>
      {menu && (
        <>
          <div className="dsh-pets-menu-scrim" onPointerDown={() => { setMenu(undefined) }} />
          <div className="dsh-pets-card-glass dsh-pets-menu" style={{ left: menu.x, top: menu.y }}>
            <button type="button" onClick={() => { setMenu(undefined); setChat(true); globalThis.setTimeout(() => inputRef.current?.focus(), 30) }}>{t.newChat}</button>
            <button type="button" onClick={() => { setMenu(undefined); localStorage.removeItem(POS_KEY); setPos(loadPos()) }}>{t.resetPosition}</button>
            <button type="button" onClick={hide}>{t.hide}</button>
          </div>
        </>
      )}
    </div>
  )
}


/** A dismissible message at the bottom of the window, e.g. a Pets chat that could not be opened. */
export function Notice() {
  const notice = useStore(s => s.notice)
  useEffect(() => {
    if (!notice) return
    const id = globalThis.setTimeout(() => { set({ notice: undefined }) }, 10_000)
    return () => { globalThis.clearTimeout(id) }
  }, [notice])
  if (!notice) return null
  return (
    <div className="dsh-pets-card-glass dsh-pets-notice" role="alert">
      <span>{notice}</span>
      <button type="button" aria-label={strings().dismiss} onClick={() => { set({ notice: undefined }) }}>×</button>
    </div>
  )
}
