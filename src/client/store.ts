/** Page-local snapshot of the Host pet library and settings, plus activity threads. */
import { useSyncExternalStore } from 'react'
import { api, type LiveView, type PetState, type ThreadStatus } from './api.ts'

export interface Thread { id: string; title: string; status: ThreadStatus }

export interface Snapshot {
  state: PetState | undefined
  error: string | undefined
  threads: Thread[]
  busy: boolean
  live: Record<string, LiveView>
  /** A message for the user that has no other place to appear, e.g. a Pets chat that failed to open. */
  notice: string | undefined
}

let snapshot: Snapshot = { state: undefined, error: undefined, threads: [], busy: false, live: {}, notice: undefined }
const listeners = new Set<() => void>()

export function set(patch: Partial<Snapshot>): void {
  snapshot = { ...snapshot, ...patch }
  for (const listener of listeners) listener()
}

export function get(): Snapshot { return snapshot }

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useStore<T>(select: (s: Snapshot) => T): T {
  return useSyncExternalStore(subscribe, () => select(snapshot))
}

/** Host-context actions the React tree cannot reach directly; set by the plugin entry. */
export const actions: { createPet: () => Promise<void> } = {
  createPet: async () => { throw new Error('Pet creation is not available') },
}

let inflight: Promise<void> | undefined
export function refresh(): Promise<void> {
  inflight ??= api.state()
    .then((state) => { set({ state, error: undefined, live: state.live ?? snapshot.live }) })
    .catch((error: unknown) => { set({ error: error instanceof Error ? error.message : String(error) }) })
    .finally(() => { inflight = undefined })
  return inflight
}

/** Run a mutating request, then reload the library. */
export async function run(task: () => Promise<unknown>): Promise<void> {
  set({ busy: true, error: undefined })
  try {
    await task()
  } catch (error) {
    set({ error: error instanceof Error ? error.message : String(error) })
  } finally {
    set({ busy: false })
    await refresh()
  }
}
