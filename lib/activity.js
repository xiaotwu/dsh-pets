// Live per-session activity for the pet capsule, folded from the Host `session/event` feed:
// turn timing, the current action and the recent steps (tool calls) of each session's latest turn.
import { basename } from 'node:path'

const MAX_STEPS = 8
const MAX_SESSIONS = 64

function parseArgs(raw) {
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw ?? {} } catch { return {} }
}

function clip(text, n = 48) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim()
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

/** Short human label for one tool call, e.g. "$ npm test", "Edit auth.ts", "Search “token refresh”". */
export function describeTool(name, rawArgs) {
  const a = parseArgs(rawArgs)
  const n = String(name ?? '').toLowerCase()
  const file = a.path ?? a.file_path ?? a.filePath ?? a.file ?? a.target ?? a.targetFile
  const cmd = a.command ?? a.cmd ?? a.script ?? a.code
  if (/bash|shell|terminal|pwsh|exec|run/.test(n) && cmd) return `$ ${clip(String(cmd).split('\n')[0], 44)}`
  if (/edit|write|replace|patch|create/.test(n) && file) return `Edit ${basename(String(file))}`
  if (/read|view|open|cat/.test(n) && file) return `Read ${basename(String(file))}`
  if (/search|grep|find|glob/.test(n)) return `Search “${clip(a.query ?? a.pattern ?? a.q ?? '', 30)}”`
  if (/web|fetch|browse/.test(n)) return `Web ${clip(a.url ?? a.query ?? '', 36)}`
  if (/image/.test(n)) return 'Generate image'
  if (/todo|plan/.test(n)) return 'Update plan'
  if (/ask|question/.test(n)) return 'Ask you a question'
  if (file) return `${name} ${basename(String(file))}`
  return String(name ?? 'Tool')
}

export class ActivityTracker {
  /** @param {() => void} onChange */
  constructor(onChange) {
    this.onChange = onChange
    /** @type {Map<string, any>} */
    this.sessions = new Map()
  }

  get(id) { return this.sessions.get(id) }

  /** Fold one committed session event. */
  apply(sessionId, event) {
    if (!sessionId || !event || typeof event.type !== 'string') return
    const time = Number(event.time) || Date.now()
    let s = this.sessions.get(sessionId)
    const touch = () => {
      if (!s) {
        s = { turn: 0, startedAt: time, endedAt: undefined, endReason: undefined, step: 0, thinking: false, steps: [] }
        this.sessions.set(sessionId, s)
        if (this.sessions.size > MAX_SESSIONS) this.sessions.delete(this.sessions.keys().next().value)
      }
      return s
    }
    const d = event.data ?? {}
    switch (event.type) {
      case 'turn/start':
        s = touch()
        Object.assign(s, { turn: d.turn, startedAt: time, endedAt: undefined, endReason: undefined, step: 0, thinking: true, steps: [] })
        break
      case 'step/start':
        s = touch()
        s.step = Number(d.step) || s.step + 1
        s.thinking = true
        break
      case 'tool/call':
        s = touch()
        s.thinking = false
        s.steps.push({ id: String(d.callId), label: describeTool(d.name, d.arguments), status: 'running', at: time })
        if (s.steps.length > MAX_STEPS) s.steps.splice(0, s.steps.length - MAX_STEPS)
        break
      case 'tool/result': {
        if (!s) return
        const id = String(d.message?.toolCallId ?? d.message?.callId ?? d.callId ?? '')
        const step = (id && s.steps.find(x => x.id === id)) ?? [...s.steps].reverse().find(x => x.status === 'running')
        if (step) { step.status = d.message?.isError || d.error ? 'error' : 'done'; step.endAt = time }
        s.thinking = !s.steps.some(x => x.status === 'running')
        break
      }
      case 'step/end':
        if (!s) return
        s.thinking = false
        break
      case 'turn/end':
        if (!s) return
        s.endedAt = time
        s.endReason = typeof d.reason === 'string' ? d.reason : d.reason?.kind ?? d.reason?.type
        s.thinking = false
        for (const x of s.steps) if (x.status === 'running') x.status = 'done'
        break
      default:
        return
    }
    this.onChange()
  }

  /** Snapshot for one session, as sent to the browser and the native window. */
  view(sessionId) {
    const s = this.sessions.get(sessionId)
    if (!s) return undefined
    const running = s.steps.find(x => x.status === 'running')
    return {
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      endReason: s.endReason,
      step: s.step,
      current: running ? running.label : s.endedAt ? undefined : s.thinking ? 'Thinking' : undefined,
      done: s.steps.filter(x => x.status !== 'running').length,
      steps: s.steps.slice(-5).map(({ label, status }) => ({ label, status })),
    }
  }
}
