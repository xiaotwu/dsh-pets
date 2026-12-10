/**
 * DeepSeek Harness Pets — browser half.
 * - Settings → Pets page (choose / import / size / show)
 * - `/pet` command toggling the floating pet
 * - Reports thread activity (Running / Needs input / Ready) to the Host, which drives the native Mini
 * - Executes Mini actions: open a thread, start a new chat from Quick Chat
 * - In-window pet fallback where the native window is unavailable
 */
import { api, type PetEvent, type ThreadStatus } from './api.ts'
import { PetsSection } from './components.tsx'
import { PetsIcon } from './icon.tsx'
import { AppPet, Notice, requestQuickChat } from './inapp.tsx'
import { lang, strings } from './i18n.ts'
import { STYLES } from './styles.ts'
import { actions, get, refresh, set, type Thread } from './store.ts'

// Minimal structural types for the services this plugin uses.
type Disposer = () => void
interface Observable<T> { getSnapshot(): T; subscribe(listener: () => void): Disposer }
interface StatusEntry { running: boolean | undefined; pendingInteraction: unknown; completionUnread: boolean }
interface SessionRow { id: string; displayTitle: string; origin?: string; running: boolean; blank?: boolean }
interface Ctx {
  effect(factory: () => Disposer | (() => Promise<void>), label?: string): unknown
  inject(deps: string[], callback: (scope: Ctx) => void): unknown
  get(name: string): any
  slots: any
  sessions: any
  uiSession: { sessionStatus: Observable<ReadonlyMap<string, StatusEntry>> }
  [key: string]: any
}

export const inject = ['slots', 'sessions', 'uiSession']

function installStyles(): Disposer {
  const el = document.createElement('style')
  el.dataset.plugin = 'dsh-pets'
  el.textContent = STYLES
  document.head.append(el)
  return () => { el.remove() }
}

/** Mirror Session status into the pet's states, prioritized needs-input > blocked > ready > running. */
function trackActivity(ctx: Ctx): Disposer {
  const order: ThreadStatus[] = ['needs-input', 'blocked', 'ready', 'running']
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastSent = ''
  const compute = (): Thread[] => {
    const statuses = ctx.uiSession.sessionStatus.getSnapshot()
    const list = ctx.sessions.list.getSnapshot() as { byId: Record<string, SessionRow> }
    const threads: Thread[] = []
    const seen = new Set<string>()
    for (const [id, entry] of statuses) {
      const row = list.byId[id]
      if (row === undefined || row.origin === 'subagent') continue
      const status: ThreadStatus | undefined = entry.pendingInteraction !== undefined ? 'needs-input'
        : entry.running === true ? 'running' : entry.completionUnread ? 'ready' : undefined
      if (status === undefined) continue
      seen.add(id)
      threads.push({ id, title: row.displayTitle, status })
    }
    for (const row of Object.values(list.byId)) {
      if (!seen.has(row.id) && row.running && row.origin !== 'subagent' && statuses.get(row.id)?.running !== false) {
        threads.push({ id: row.id, title: row.displayTitle, status: 'running' })
      }
    }
    return threads.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
  }
  const push = (force = false) => {
    timer = undefined
    const threads = compute()
    set({ threads })
    const body = { threads, lang: lang() }
    const key = JSON.stringify(body)
    if (!force && key === lastSent) return
    lastSent = key
    api.activity(body).catch(() => { lastSent = '' })
  }
  const schedule = () => { timer ??= setTimeout(push, 250) }
  const offs = [ctx.uiSession.sessionStatus.subscribe(schedule), ctx.sessions.list.subscribe(schedule)]
  const heartbeat = setInterval(() => { push(true) }, 30_000)
  push(true)
  return () => {
    for (const off of offs) off()
    clearInterval(heartbeat)
    if (timer !== undefined) clearTimeout(timer)
  }
}

function openThread(ctx: Ctx, id: string): void {
  const workspace = ctx.get('uiWorkspace')
  if (workspace?.openSession) workspace.openSession(id)
  globalThis.focus?.()
}

async function newChat(ctx: Ctx, text: string, open = false, cwd?: string): Promise<void> {
  const id: string = await ctx.sessions.create(cwd ? { cwd } : {})
  if (open) openThread(ctx, id)
  await ctx.sessions.using(id, { source: 'controllerOperation' }, async (reference: any) => {
    const binding = await reference.ready
    const result = await binding.session.prompt([{ type: 'text', text }], 'queue')
    if (result && result.ok === false) throw new Error(String(result.error?.message ?? 'prompt rejected'))
  })
}

/**
 * A clean chat for hatching a pet, inside a "Pets" workspace rooted at the pet library. A chat outside any
 * workspace starts with its composer locked ("Choose a workspace to start"), so the library is registered
 * as a workspace once and each Create reuses or makes a blank chat there.
 */
async function petChat(ctx: Ctx, petsDir: string): Promise<string> {
  const workspaces = ctx.get('workspaces')
  const ui = ctx.get('uiWorkspace')
  if (workspaces?.create && ui?.connectWorkspace) {
    const items: Array<{ workspaceId: string; path: string }> = workspaces.list?.getSnapshot?.().items ?? []
    let workspace = items.find(item => item.path === petsDir)
    if (!workspace) {
      // Before 0.9 the workspace was the old pet library folder, which has since moved: label it as old.
      const legacyPath = petsDir.replace(/\/created\/?$/, '/pets')
      const legacy = items.find(item => item.path === legacyPath)
      if (legacy) await workspaces.rename?.(legacy.workspaceId, 'Pets (old)').catch(() => undefined)
      workspace = await workspaces.create({ path: petsDir })
      await workspaces.rename?.(workspace!.workspaceId, 'Pets').catch(() => undefined)
    }
    // Always Standard mode: hatch-pet needs its skill catalog and direct image tools, and the user's
    // new-task default may be PTC, Minimal or Creator.
    return await ui.connectWorkspace(workspace!.workspaceId, { agentPreset: 'standard' })
  }
  return await ctx.sessions.create({ cwd: petsDir })
}

/**
 * Run an event that must happen once (every open window receives it) in the window that claims it, and
 * tell the user when it fails instead of failing silently.
 */
async function once(event: PetEvent, task: () => Promise<void>): Promise<void> {
  try {
    if (!(await api.claim(event.seq))) return
    await task()
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    console.warn('[dsh-pets]', event.type, 'failed', error)
    set({ notice: event.type === 'pet-chat' ? strings().petChatFailed(reason) : reason })
  }
}

/** Long-poll Host events produced by the native Mini. */
function listen(ctx: Ctx): Disposer {
  const controller = new AbortController()
  let after = -1
  const handle = (event: PetEvent) => {
    switch (event.type) {
      case 'open-thread': if (event.id) openThread(ctx, event.id); break
      case 'new-chat': if (event.text) void once(event, () => newChat(ctx, event.text!)); break
      case 'focus-app': globalThis.focus?.(); break
      case 'quick-chat': globalThis.focus?.(); requestQuickChat(); break
      case 'settings': case 'library': void refresh(); break
      case 'activity': if (event.live) set({ live: event.live }); break
      case 'pet-chat': if (event.prompt) void once(event, () => startPetChat(ctx, event)); break
    }
  }
  void (async () => {
    while (!controller.signal.aborted) {
      try {
        if (after < 0) after = (await api.state()).seq
        const response = await api.events(after, controller.signal)
        for (const event of response.events) handle(event)
        after = response.seq
      } catch {
        if (controller.signal.aborted) return
        await new Promise(resolve => setTimeout(resolve, 3000))
        after = -1
      }
    }
  })()
  return () => { controller.abort() }
}

/**
 * `/pet create | repair | upgrade`: copy the images attached to the command into the Pets workspace, then
 * open a Pets chat, send the hatch-pet request there and show it.
 */
async function startPetChat(ctx: Ctx, event: PetEvent): Promise<void> {
  const { petsDir } = await api.create()
  const paths: string[] = []
  if (event.sessionId && event.attachments?.length) {
    await ctx.sessions.using(event.sessionId, { source: 'controllerOperation' }, async (reference: any) => {
      const binding = await reference.ready
      for (const attachment of event.attachments ?? []) {
        const read = await binding.session.readAttachment(attachment)
        const data: Uint8Array | undefined = read?.ok === false ? undefined : (read?.value ?? read)?.data
        if (!data) continue
        const ext = attachment.mediaType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png'
        paths.push((await api.reference(data, ext)).path)
      }
    })
  }
  const text = paths.length > 0 ? `${event.prompt}\n\nReference images: ${paths.join(', ')}` : event.prompt!
  const id = await petChat(ctx, petsDir)
  openThread(ctx, id)
  await ctx.sessions.using(id, { source: 'controllerOperation' }, async (reference: any) => {
    const binding = await reference.ready
    const result = await binding.session.prompt([{ type: 'text', text }], 'queue')
    if (result && result.ok === false) throw new Error(String(result.error?.message ?? 'prompt rejected'))
  })
}

export function apply(ctx: Ctx): void {
  ctx.effect(installStyles, 'dsh-pets: styles')
  ctx.effect(() => trackActivity(ctx), 'dsh-pets: activity')
  ctx.effect(() => listen(ctx), 'dsh-pets: mini events')
  void refresh()

  // Create: install the hatch-pet skill, then open a clean chat where the user describes the pet.
  // The chat works inside the pet library itself, so Workspace Write permits installing the result.
  actions.createPet = async () => {
    const { petsDir } = await api.create()
    openThread(ctx, await petChat(ctx, petsDir))
  }

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'dsh-pets',
    order: 60,
    label: () => strings().nav,
  }, PetsSection))

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'dsh-pets-in-window',
    order: 90,
  }, () => <AppPet actions={{ openThread: (id) => { openThread(ctx, id) }, newChat: (text) => newChat(ctx, text) }} />))

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'dsh-pets-notice',
    order: 91,
  }, Notice))

  ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon',
    id: 'dsh-pets',
  }, ({ size, active }: { size?: number; active?: boolean }) => <PetsIcon size={size ?? 16} active={active === true} />))

  // `/pet` is a Host command (lib/index.js) so it can take a description and attached images.
}
