/**
 * In-app pet: the "app only" display mode (and the fallback where the native floating window is
 * unavailable). Mirrors the floating window: status bubble, hover controls, Quick Chat, thread list,
 * drag to move, click to react, gaze that follows the pointer, reduced-motion aware.
 */
import { useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { strings } from './i18n.ts'
import { animationFor, PetSprite } from './sprite.tsx'
import { set, useStore } from './store.ts'

export interface AppPetActions {
  openThread: (id: string) => void
  newChat: (text: string) => Promise<void>
}

const POS_KEY = 'dsh-pets:position'
interface Pos { right: number; bottom: number }

/** Keep the pet's own box inside the window; transparent sprite margins may overhang a little. */
function clampPos(p: Pos, w: number, h: number): Pos {
  return {
    right: Math.min(Math.max(-w * 0.06, p.right), globalThis.innerWidth - w * 0.94),
    bottom: Math.min(Math.max(-h * 0.04, p.bottom), globalThis.innerHeight - h),
  }
}

function loadPos(): Pos {
  try {
    const v = JSON.parse(localStorage.getItem(POS_KEY) ?? '') as Pos
    if (Number.isFinite(v.right) && Number.isFinite(v.bottom)) return v
  } catch { /* default */ }
  return { right: 28, bottom: 96 }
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
  const [pos, setPos] = useState<Pos>(loadPos)
  const [hover, setHover] = useState(false)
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
  const at = clampPos(pos, petW, petH)
  // Panels open below the pet, or above it when the pet sits near the bottom; they hug the nearer side edge.
  const below = at.bottom > 240
  const leftGap = globalThis.innerWidth - at.right - petW
  const align = at.right < 150 ? 'end' : leftGap < 150 ? 'start' : 'center'
  const animation = oneShot ?? animationFor(status)
  const showControls = !pet || hover || chat || tray

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    drag.current = { x: e.clientX, y: e.clientY, start: pos, moved: false }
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

  return (
    <div className="dsh-pets-app" style={{ right: at.right, bottom: at.bottom, width: petW, height: petH }}
      onMouseEnter={() => { setHover(true) }} onMouseLeave={() => { setHover(false) }}>
      {status !== 'idle' && below && (
        <div className={`dsh-pets-bubble dsh-pets-float-top align-${align} s-${status}`}>
          <i />{t.status[status]}{threads[0] ? ` · ${threads[0].title}` : ''}
        </div>
      )}
      {pet && (
        <div ref={petRef} className="dsh-pets-app-pet" title={pet.displayName}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
          onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }) }}>
          <PetSprite pet={pet} animation={animation} height={Math.round(132 * scale)} look={oneShot ? undefined : look} />
        </div>
      )}
      <div className={`dsh-pets-stack ${below ? 'below' : 'above'} align-${align}`}>
      {status !== 'idle' && !below && (
        <div className={`dsh-pets-bubble s-${status}`}>
          <i />{t.status[status]}{threads[0] ? ` · ${threads[0].title}` : ''}
        </div>
      )}
      <div className={`dsh-pets-controls${showControls ? ' show' : ''}`} role="toolbar" aria-label={t.title}>
        <button type="button" title={t.newChat} aria-pressed={chat}
          onClick={() => { setChat(v => !v); setTray(false); globalThis.setTimeout(() => inputRef.current?.focus(), 30) }}>
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z M14 7.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" title={t.threads} aria-pressed={tray} onClick={() => { setTray(v => !v); setChat(false) }}>
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z M10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {status !== 'idle' && <span className={`dsh-pets-badge s-${status}`} />}
        </button>
        {(chat || tray) && (
          <button type="button" title={t.collapse} onClick={() => { setChat(false); setTray(false) }}>
            <svg viewBox="0 0 24 24" width="16" height="16"><path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
      </div>
      {chat && (
        <form className="dsh-pets-card-glass dsh-pets-chat" onSubmit={(e) => { e.preventDefault(); void send() }}>
          <input ref={inputRef} value={text} placeholder={t.placeholder} disabled={sending}
            onChange={(e) => { setText(e.target.value) }}
            onKeyDown={(e) => { if (e.key === 'Escape') setChat(false) }} />
          <button type="submit" disabled={!text.trim() || sending} aria-label={t.send}>
            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
      )}
      {tray && (
        <div className="dsh-pets-card-glass dsh-pets-tray">
          <div className="dsh-pets-tray-head">{t.threads}</div>
          {threads.length === 0 && <div className="dsh-pets-tray-empty">{t.noThreads}</div>}
          {threads.slice(0, 6).map(th => (
            <button type="button" key={th.id} className="dsh-pets-tray-row" onClick={() => { actions.openThread(th.id); setTray(false) }}>
              <span className={`dsh-pets-dot s-${th.status}`} />
              <span className="dsh-pets-tray-title">{th.title}</span>
              <span className="dsh-pets-tray-status">{t.status[th.status]}</span>
            </button>
          ))}
        </div>
      )}
      </div>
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

