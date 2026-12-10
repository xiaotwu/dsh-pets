/** Browser access to the Host routes under /api/pets/*. */

export interface PetRecord {
  key: string
  id: string
  source: 'builtin' | 'created' | 'imported' | 'linked'
  displayName: string
  description: string
  mediaType: string
  width: number
  height: number
  rows: number
  columns: number
  cellWidth: number
  cellHeight: number
  spriteVersionNumber: 1 | 2
  revision: number
  removable: boolean
}

export interface PetSettings {
  petKey: string
  visible: boolean
  scale: number
  shortcut: boolean
  display: 'global' | 'app'
}

export interface PetState {
  ok: boolean
  settings: PetSettings
  pets: PetRecord[]
  linkedDir: string
  dataDir: string
  miniSupported: boolean
  miniRunning: boolean
  canCreate: boolean
  live?: Record<string, LiveView>
  seq: number
}

export type ThreadStatus = 'running' | 'needs-input' | 'ready' | 'blocked'

/** Live progress of one thread's latest turn, folded on the Host from session events. */
export interface LiveView {
  startedAt: number
  endedAt?: number
  endReason?: string
  step: number
  current?: string
  done: number
  steps: { label: string; status: 'running' | 'done' | 'error' }[]
}

export interface PetEvent {
  seq: number
  type: 'open-thread' | 'new-chat' | 'focus-app' | 'settings' | 'library' | 'quick-chat' | 'activity' | 'pet-chat'
  id?: string
  text?: string
  settings?: PetSettings
  live?: Record<string, LiveView>
  /** pet-chat: the request for hatch-pet, the chat the /pet command came from, and its attached images. */
  prompt?: string
  sessionId?: string
  attachments?: Array<{ attachmentId: string; mediaType: string; bytes: number; width: number; height: number; name?: string }>
}

function url(path: string): string {
  return new URL(`api/pets/${path}`, document.baseURI).toString()
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url(path), { credentials: 'same-origin', cache: 'no-store', ...init })
  const body = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
  if (!response.ok || body.ok === false) throw new Error(body.error ?? `HTTP ${response.status}`)
  return body as T
}

const post = <T>(path: string, body: unknown) => call<T>(path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
})

export const api = {
  state: () => call<PetState>('state'),
  settings: (patch: Partial<PetSettings>) => post<{ settings: PetSettings }>('settings', patch),
  activity: (body: { threads: { id: string; title: string; status: ThreadStatus }[]; lang: string }) => post('activity', body),
  create: () => post<{ skillPath: string; petsDir: string }>('create', {}),
  remove: (key: string) => post('remove', { key }),
  rename: (key: string, displayName: string) => post('rename', { key, displayName }),
  importSource: (source: string) => post<{ pets: PetRecord[]; skipped: string[] }>('import?kind=source', { source }),
  async importFile(file: File, displayName?: string): Promise<{ pets: PetRecord[] }> {
    const q = new URLSearchParams({ fileName: file.name })
    if (displayName) q.set('displayName', displayName)
    return await call(`import?${q.toString()}`, {
      method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: await file.arrayBuffer(),
    })
  },
  /** Save a reference image into the Pets workspace; returns its absolute path. */
  reference: (data: Uint8Array, ext: string) => call<{ path: string }>(`reference?ext=${encodeURIComponent(ext)}`, {
    method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: data,
  }),
  /** True for the one window that should act on an event every window receives. */
  claim: async (seq: number) => (await post<{ claimed: boolean }>('claim', { seq })).claimed,
  events: (after: number, signal: AbortSignal) => call<{ seq: number; events: PetEvent[] }>(`events?after=${after}`, { signal }),
  spriteUrl: (pet: PetRecord) => `${url('sprite')}?key=${encodeURIComponent(pet.key)}&rev=${pet.revision}`,
}
