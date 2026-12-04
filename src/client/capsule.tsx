/**
 * Glass capsule shown above the pet while a thread has status, with an expandable live detail card:
 * current action, elapsed time, a progress bar and the latest steps.
 */
import { useEffect, useState } from 'react'
import type { LiveView, ThreadStatus } from './api.ts'
import { Fit } from './fit.tsx'
import { strings } from './i18n.ts'

const COLOR: Record<ThreadStatus, string> = {
  running: '#8aa9ff', 'needs-input': '#ffb35c', ready: '#4fd69c', blocked: '#ff6b6b',
}

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => { setNow(Date.now()) }, 1000)
    return () => { clearInterval(id) }
  }, [active])
  return now
}

function Ring({ status }: { status: ThreadStatus }) {
  const c = COLOR[status]
  return (
    <span className={`dsh-cap-ring s-${status}`} style={{ color: c }} aria-hidden="true">
      <svg viewBox="0 0 20 20" width="18" height="18">
        <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.2" />
        {status === 'running' && (
          <g className="dsh-cap-arc">
            <defs>
              <linearGradient id="dsh-cap-tail" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity="0" />
                <stop offset="1" stopColor="currentColor" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path d="M3.2 13.6A7.5 7.5 0 0 1 10 2.5" fill="none" stroke="url(#dsh-cap-tail)" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M10 2.5a7.5 7.5 0 0 1 7.5 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="17.5" cy="10" r="1.6" fill="currentColor" />
          </g>
        )}
        {status === 'needs-input' && <><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M10 6.2v4.6M10 13.6v.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></>}
        {status === 'ready' && <><circle cx="10" cy="10" r="7.5" fill="currentColor" /><path className="dsh-cap-check" d="M6.6 10.2l2.3 2.3 4.6-4.8" fill="none" stroke="#0e1a14" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>}
        {status === 'blocked' && <><circle cx="10" cy="10" r="7.5" fill="currentColor" /><path d="M7.4 7.4l5.2 5.2M12.6 7.4l-5.2 5.2" stroke="#2a0d0d" strokeWidth="2" strokeLinecap="round" /></>}
      </svg>
    </span>
  )
}

export interface CapsuleProps {
  status: ThreadStatus
  title: string
  live: LiveView | undefined
  more: number
  onOpen: () => void
  onMore: () => void
}

export function Capsule({ status, title, live, more, onOpen, onMore }: CapsuleProps) {
  const t = strings()
  const [open, setOpen] = useState(false)
  const running = status === 'running' && live !== undefined && live.endedAt === undefined
  const now = useNow(running)
  const elapsed = live ? (live.endedAt ?? now) - live.startedAt : undefined
  // The running step is shown as the current action; the list holds finished steps only.
  const steps = (live?.steps ?? []).filter(s => s.status !== 'running')
  const pillText = running && live?.current && live.current !== 'Thinking' ? live.current : title
  const current = status === 'needs-input' ? t.waitingYou : live?.current === 'Thinking' ? t.thinking : live?.current

  return (
    <div className="dsh-cap" style={{ ['--cap' as string]: COLOR[status] }}>
      {open && (
        <Fit><div className="dsh-cap-card" role="dialog" aria-label={title}>
          <div className="dsh-cap-head">
            <span className="dsh-cap-head-title">{title}</span>
            {elapsed !== undefined && <span className="dsh-cap-time">{clock(elapsed)}</span>}
          </div>
          <div className={`dsh-cap-bar${running ? ' live' : ''}`}><span style={{ width: running ? undefined : status === 'ready' ? '100%' : '35%' }} /></div>
          {current && <div className="dsh-cap-current"><Ring status={status} /><span>{current}</span></div>}
          {steps.length > 0 && (
            <ol className="dsh-cap-steps">
              {steps.map((s, i) => (
                <li key={i} className={`st-${s.status}`} style={{ animationDelay: `${i * 40}ms` }}>
                  <i aria-hidden="true">{s.status === 'done' ? '✓' : s.status === 'error' ? '✕' : '•'}</i>
                  <span>{s.label}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="dsh-cap-foot">
            <span>{live ? t.stepsDone(live.done) : t.status[status]}</span>
            {more > 0 && <button type="button" onClick={onMore}>{t.moreThreads(more)}</button>}
            <button type="button" className="primary" onClick={onOpen}>{t.open}</button>
          </div>
        </div></Fit>
      )}
      <Fit><button type="button" key={status} className={`dsh-cap-pill s-${status}`} aria-expanded={open} onClick={() => { setOpen(v => !v) }}>
        <Ring status={status} />
        <span className="dsh-cap-label">
          <b>{t.status[status]}</b>
          <span className="dsh-cap-sep">·</span>
          <span className="dsh-cap-title" key={pillText}>{pillText}</span>
        </span>
        {elapsed !== undefined && <span className="dsh-cap-time">{clock(elapsed)}</span>}
      </button></Fit>
    </div>
  )
}
