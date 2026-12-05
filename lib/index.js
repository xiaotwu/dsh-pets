// DeepSeek Harness Pets — Host half.
// Owns the pet library (built-in, created, imported and Codex Pets folders), the
// persisted pet preferences, the activity snapshot the browser reports, and the
// native macOS floating window ("Mini") that shows the pet above other apps.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, watch, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActivityTracker } from './activity.js'
import { PetLibrary } from './library.js'

export const name = 'dsh-pets'
export const inject = ['connection']

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BUILTIN_DIR = join(ROOT, 'assets', 'pets')
const MINI_BIN = join(ROOT, 'bin', 'pet-mini')
const PACK_BIN = join(ROOT, 'bin', 'pet-pack')
const SKILL_TEMPLATE = join(ROOT, 'skills', 'hatch-pet', 'SKILL.md')
const DEFAULT_PET = 'builtin:whale-chan'
const MINI_KEY = 'mini'

const DEFAULT_SETTINGS = {
  petKey: DEFAULT_PET,
  visible: false,
  scale: 1,
  shortcut: true,
  // 'global': native floating window above every app (macOS); 'app': only inside the DeepSeek Harness window.
  display: 'app',
}

const STATUS_ORDER = ['needs-input', 'blocked', 'ready', 'running']

const LABELS = {
  en: {
    running: 'Running', 'needs-input': 'Needs input', ready: 'Ready', blocked: 'Blocked', idle: 'Idle',
    newChat: 'New chat', placeholder: 'Ask DeepSeek…', threads: 'Threads', noThreads: 'No active threads',
    hide: 'Hide', openApp: 'Open DeepSeek Harness', changePet: 'Change pet', mini: 'Mini (no pet)',
    size: 'Pet size', reset: 'Reset size', send: 'Send', shortcutHint: '⌥Space',
    open: 'Open', thinking: 'Thinking…', waitingYou: 'Waiting for you', stepsDone: '%d done',
  },
  zh: {
    running: '运行中', 'needs-input': '需要输入', ready: '已完成', blocked: '受阻', idle: '空闲',
    newChat: '新对话', placeholder: '向 DeepSeek 提问…', threads: '对话', noThreads: '暂无活动对话',
    hide: '隐藏', openApp: '打开 DeepSeek Harness', changePet: '更换宠物', mini: 'Mini（不显示宠物）',
    size: '宠物大小', reset: '恢复默认大小', send: '发送', shortcutHint: '⌥空格',
    open: '打开', thinking: '思考中…', waitingYou: '等你回复', stepsDone: '已完成 %d 步',
  },
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function readJson(file, fallback) {
  try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return fallback }
}

function writeJsonAtomic(file, value) {
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(value))
  renameSync(tmp, file)
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ dataDir?: string, codexDir?: string, autoStartMini?: boolean }} config
 */
export function apply(ctx, config = {}) {
  const log = typeof ctx.logger === 'function' ? ctx.logger('pets') : console
  const dataDir = config.dataDir || join(homedir(), '.dsh', 'pets')
  mkdirSync(dataDir, { recursive: true })
  const library = new PetLibrary({ dataDir, builtinDir: BUILTIN_DIR, codexDir: config.codexDir })
  let migrated = {}
  try { migrated = library.migrateLegacy() } catch (error) { log.warn?.('pets: could not migrate the old pet folders', error) }
  mkdirSync(library.importDir, { recursive: true })
  mkdirSync(library.workDir, { recursive: true })

  const settingsFile = join(dataDir, 'settings.json')
  const stateFile = join(dataDir, 'mini-state.json')
  const actionsFile = join(dataDir, 'mini-actions.jsonl')
  let settings = { ...DEFAULT_SETTINGS, ...readJson(settingsFile, {}) }
  if (migrated[settings.petKey]) {
    settings.petKey = migrated[settings.petKey]
    try { writeJsonAtomic(settingsFile, settings) } catch { /* keeps working from memory */ }
  }
  let activity = { status: 'idle', threads: [], lang: 'en', updatedAt: 0 }

  // Live steps / timing per session from the Host event feed, throttled to the pet surfaces.
  let liveTimer
  const tracker = new ActivityTracker(() => {
    liveTimer ??= setTimeout(() => {
      liveTimer = undefined
      publish()
      emit('activity', { live: liveViews() })
    }, 300)
  })
  function liveViews() {
    const out = {}
    for (const t of activity.threads.slice(0, 6)) {
      const v = tracker.view(t.id)
      if (v) out[t.id] = v
    }
    return out
  }
  ctx.on('session/event', (session, event) => {
    try { tracker.apply(String(session?.id ?? ''), event) } catch { /* never break the feed */ }
  })
  ctx.effect(() => () => { if (liveTimer) clearTimeout(liveTimer) }, 'dsh-pets: live activity timer')

  // ---- browser event queue (long-poll) ----
  let seq = 0
  const events = []
  const waiters = new Set()
  function emit(type, payload = {}) {
    events.push({ seq: ++seq, type, ...payload })
    if (events.length > 100) events.splice(0, events.length - 100)
    for (const wake of waiters) wake()
    waiters.clear()
  }

  // A pet hatched or repaired in the Pets workspace lands in created/<id>/ by pet-pack, outside any
  // route: watch for its pet.json / sprite sheet so the library and the visible pet update at once.
  ctx.effect(() => {
    let timer
    let watcher
    try {
      watcher = watch(library.createdDir, { recursive: true }, (_event, file) => {
        const name = String(file ?? '')
        if (name.startsWith('.') || name.startsWith('dsh-image-gen') || !/(^|\/)[^/]+\/(pet\.json|spritesheet\.[a-z]+)$/.test(name)) return
        clearTimeout(timer)
        timer = setTimeout(() => { publish(); emit('library') }, 600)
      })
    } catch (error) { log.warn?.('pets: cannot watch the created pets folder', error) }
    return () => { clearTimeout(timer); watcher?.close() }
  }, 'dsh-pets: created pets watcher')

  function saveSettings(patch) {
    settings = { ...settings, ...patch }
    settings.scale = Math.min(2, Math.max(0.5, Number(settings.scale) || 1))
    writeJsonAtomic(settingsFile, settings)
    publish()
    emit('settings', { settings })
  }

  function selectedPet() {
    if (settings.petKey === MINI_KEY) return undefined
    return library.find(settings.petKey) ?? library.find(DEFAULT_PET) ?? library.list()[0]
  }

  function labels() {
    return String(activity.lang).toLowerCase().startsWith('zh') ? LABELS.zh : LABELS.en
  }

  // ---- state file consumed by the native Mini ----
  function publish() {
    const pet = selectedPet()
    const l = labels()
    const top = activity.threads.find(t => t.status === activity.status)
    const state = {
      // The native window only shows the pet in global mode; app mode is rendered by the browser half.
      visible: Boolean(settings.visible) && settings.display === 'global' && miniSupported(),
      display: settings.display,
      shortcut: Boolean(settings.shortcut),
      scale: settings.scale,
      petKey: settings.petKey,
      pet: pet === undefined ? null : {
        key: pet.key,
        name: pet.displayName,
        spritesheetPath: pet.spritesheetPath,
        rows: pet.rows,
        columns: pet.columns,
        revision: pet.revision,
      },
      pets: library.list().map(p => ({ key: p.key, name: p.displayName })),
      status: activity.status,
      statusLabel: l[activity.status] ?? '',
      bubble: activity.status === 'idle' ? '' : `${l[activity.status]}${top ? ` · ${top.title}` : ''}`,
      threads: activity.threads.slice(0, 12).map(t => ({ ...t, statusLabel: l[t.status] ?? '', live: tracker.view(t.id) })),
      labels: l,
      revision: Date.now(),
    }
    try { writeJsonAtomic(stateFile, state) } catch (error) { log.warn?.('pets: cannot write mini state', error) }
  }

  // ---- native Mini lifecycle (macOS only) ----
  let mini
  let restarts = 0
  let disposed = false
  function miniSupported() {
    return process.platform === 'darwin' && existsSync(MINI_BIN)
  }
  function startMini() {
    if (disposed || mini !== undefined || !miniSupported()) return
    publish()
    const bundleId = process.env.__CFBundleIdentifier || 'com.deepseek.dsh'
    const child = spawn(MINI_BIN, ['--data-dir', dataDir, '--parent-pid', String(process.pid), '--app-bundle-id', bundleId], {
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    mini = child
    child.stderr?.on('data', chunk => { log.debug?.(`pet-mini: ${String(chunk).trim()}`) })
    child.on('exit', () => {
      if (mini === child) mini = undefined
      // Restart after any exit we did not ask for (crash, or killed from outside), with backoff.
      if (disposed || child.dshStopping) return
      if (restarts++ < 5) setTimeout(startMini, 1000 * restarts)
    })
    child.on('error', (error) => { log.warn?.('pets: cannot start pet-mini', error) })
  }
  function stopMini() {
    const child = mini
    mini = undefined
    if (child !== undefined && child.exitCode === null) {
      child.dshStopping = true
      child.kill('SIGTERM')
    }
  }

  // ---- actions written by the native Mini ----
  function drainActions() {
    if (!existsSync(actionsFile)) return
    let raw = ''
    try {
      const claimed = `${actionsFile}.${process.pid}.reading`
      renameSync(actionsFile, claimed)
      raw = readFileSync(claimed, 'utf8')
      rmSync(claimed, { force: true })
    } catch { return }
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue
      let action
      try { action = JSON.parse(line) } catch { continue }
      handleMiniAction(action)
    }
  }
  function handleMiniAction(action) {
    switch (action.type) {
      case 'show':
        if (!settings.visible) saveSettings({ visible: true })
        // In app mode the shortcut brings the app forward and opens the in-app Quick Chat.
        if (settings.display === 'app') emit('quick-chat')
        break
      case 'hide': saveSettings({ visible: false }); break
      case 'select-pet': if (typeof action.key === 'string') saveSettings({ petKey: action.key }); break
      case 'scale': saveSettings({ scale: action.scale }); break
      case 'open-thread': if (typeof action.id === 'string') emit('open-thread', { id: action.id }); break
      case 'new-chat':
        if (typeof action.text === 'string' && action.text.trim()) emit('new-chat', { text: action.text.trim().slice(0, 20000) })
        else emit('focus-app')
        break
      case 'open-app': emit('focus-app'); break
      default: break
    }
  }

  const timer = setInterval(drainActions, 250)
  ctx.effect(() => () => {
    disposed = true
    clearInterval(timer)
    stopMini()
    for (const wake of waiters) wake()
    waiters.clear()
  }, 'dsh-pets: mini lifecycle')

  publish()
  if (config.autoStartMini !== false) startMini()

  // ---- companion image generator (dsh-image-gen) ----
  // Create pet needs real image generation. dsh-pets declares dsh-image-gen as a dependency and,
  // the first time it runs, makes it an enabled profile bundle through the app's plugin manager.
  // It acts once: if the user later turns dsh-image-gen off, it stays off.
  const COMPANION = 'dsh-image-gen'
  const COMPANION_SPEC = 'dsh-image-gen@^0.12.5'
  ctx.inject(['pluginManager'], (scope) => {
    if (settings.companionSetup === 'done' || config.installImageGen === false) return
    const manager = scope.get('pluginManager')
    void (async () => {
      try {
        const bundles = await manager.listBundles()
        const existing = bundles.find(b => b.name === COMPANION && b.installed)
        if (existing === undefined) {
          log.info?.(`pets: installing ${COMPANION} for pet creation`)
          await manager.installBundle(COMPANION_SPEC, { enabled: true })
        } else if (!existing.enabled) {
          await manager.setBundleEnabled(COMPANION, true)
        }
        saveSettings({ companionSetup: 'done' })
      } catch (error) {
        log.warn?.(`pets: could not set up ${COMPANION}`, error)
      }
    })()
  })

  // ---- authenticated routes under /api/pets/* ----
  const route = (path, methods, fetch, requestBody = 'buffered') =>
    ctx.connection.fetch.register({ path: `/api/pets/${path}`, methods, requestBody, fetch: async (request) => {
      try { return await fetch(request) } catch (error) {
        return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400)
      }
    } })

  route('state', ['GET'], async () => { publish(); return json({
    ok: true,
    settings,
    pets: library.list().map(({ spritesheetPath, ...pet }) => pet),
    codexDir: library.codexDir,
    dataDir,
    miniSupported: miniSupported(),
    miniRunning: mini !== undefined,
    canCreate: process.platform === 'darwin' && existsSync(PACK_BIN),
    live: liveViews(),
    seq,
  }) })

  route('sprite', ['GET', 'HEAD'], async (request) => {
    const key = new URL(request.url).searchParams.get('key') ?? ''
    const pet = library.find(key)
    if (pet === undefined) return new Response('not found', { status: 404 })
    const body = request.method === 'HEAD' ? null : readFileSync(pet.spritesheetPath)
    return new Response(body, {
      headers: { 'content-type': pet.mediaType, 'cache-control': 'no-store', 'content-length': String(statSync(pet.spritesheetPath).size) },
    })
  })

  route('settings', ['POST'], async (request) => {
    const body = await request.json()
    const patch = {}
    if (typeof body.petKey === 'string') patch.petKey = body.petKey
    if (typeof body.visible === 'boolean') patch.visible = body.visible
    if (body.scale !== undefined) patch.scale = Number(body.scale)
    if (typeof body.shortcut === 'boolean') patch.shortcut = body.shortcut
    if (body.display === 'global' || body.display === 'app') patch.display = body.display
    saveSettings(patch)
    if (settings.visible) { restarts = 0; startMini() }
    return json({ ok: true, settings })
  })

  route('activity', ['POST'], async (request) => {
    const body = await request.json()
    const threads = Array.isArray(body.threads) ? body.threads
      .filter(t => t && typeof t.id === 'string' && STATUS_ORDER.includes(t.status))
      .map(t => ({ id: t.id, title: String(t.title ?? '').slice(0, 80), status: t.status }))
      .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)) : []
    const status = threads[0]?.status ?? 'idle'
    const next = { status, threads, lang: typeof body.lang === 'string' ? body.lang : activity.lang, updatedAt: Date.now() }
    const changed = JSON.stringify([next.status, next.threads, next.lang]) !== JSON.stringify([activity.status, activity.threads, activity.lang])
    activity = next
    if (changed) publish()
    return json({ ok: true, status })
  })

  route('import', ['POST'], async (request) => {
    const url = new URL(request.url)
    const kind = url.searchParams.get('kind')
    let pets = []
    let skipped = []
    if (kind === 'source') {
      const body = await request.json()
      const result = await library.importSource(body.source)
      pets = result.pets
      skipped = result.skipped
    } else {
      const data = Buffer.from(await request.arrayBuffer())
      pets = [library.importUpload({
        fileName: url.searchParams.get('fileName') ?? 'pet.png',
        displayName: url.searchParams.get('displayName') ?? undefined,
        description: url.searchParams.get('description') ?? undefined,
        data,
      })]
    }
    publish()
    emit('library')
    return json({ ok: true, skipped, pets: pets.map(({ spritesheetPath, ...pet }) => pet) })
  }, 'buffered')

  // Create pet: install the bundled hatch-pet skill; the browser then opens a chat that uses it.
  function installSkill() {
    if (!existsSync(PACK_BIN)) throw new Error('Pet creation needs the macOS pet-pack tool, which is missing from this install')
    const dshHome = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
    const dir = join(dshHome, 'skills', 'hatch-pet')
    mkdirSync(dir, { recursive: true })
    const body = readFileSync(SKILL_TEMPLATE, 'utf8')
      .replaceAll('{{PET_PACK}}', PACK_BIN)
      .replaceAll('{{CREATED_DIR}}', library.createdDir)
    writeFileSync(join(dir, 'SKILL.md'), body)
    return join(dir, 'SKILL.md')
  }

  route('create', ['POST'], async () => {
    const skillPath = installSkill()
    return json({ ok: true, skillPath, petsDir: library.createdDir })
  })

  // A reference image attached to `/pet create` / `/pet repair`, forwarded by the browser: saved into the
  // Pets workspace so the hatch-pet run can copy it into refs/.
  route('reference', ['POST'], async (request) => {
    const url = new URL(request.url)
    const ext = /^(png|jpe?g|webp|gif)$/.test(url.searchParams.get('ext') ?? '') ? url.searchParams.get('ext') : 'png'
    const data = Buffer.from(await request.arrayBuffer())
    if (data.length === 0 || data.length > 30 * 1024 * 1024) throw new Error('Reference image must be 1 byte to 30 MiB')
    const dir = join(library.workDir, '_incoming')
    mkdirSync(dir, { recursive: true })
    const path = join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}.${ext}`)
    writeFileSync(path, data)
    return json({ ok: true, path })
  })

  // ---- /pet: the pet's one command ----
  // `/pet` alone wakes or tucks away the pet, like Codex. Its subcommands reach everything else from any
  // chat: create, repair or upgrade a pet in a fresh Pets chat (the browser opens it), switch, list, show, hide.
  const PET_USAGE = [
    '/pet — wake or tuck away',
    '/pet create <description> — hatch a new pet (attach reference images to copy a character)',
    '/pet repair <pet> <what to fix> — redraw only the rows that need it',
    '/pet upgrade <pet> — add the 16 look directions to an older 9-row pet',
    '/pet use <pet> — make a pet the active one',
    '/pet list — show every pet',
    '/pet show | hide — show or hide the pet',
  ].join('\n')
  const SOURCE_LABEL = { builtin: 'Built-in', created: 'Created', imported: 'Imported', codex: 'Codex' }

  /** One pet by name or id: an exact match first, then a unique partial match; otherwise the candidates. */
  function resolvePet(query) {
    const q = String(query ?? '').trim().toLowerCase()
    if (!q) return { error: 'Name a pet. Pets: ' + library.list().map(p => p.displayName).join(', ') }
    const pets = library.list()
    const exact = pets.filter(p => p.displayName.toLowerCase() === q || p.id === q || p.key === q)
    const found = exact.length > 0 ? exact : pets.filter(p => p.displayName.toLowerCase().includes(q) || p.id.includes(q))
    if (found.length === 1) return { pet: found[0] }
    if (found.length === 0) return { error: `No pet named "${query}". Pets: ${pets.map(p => p.displayName).join(', ')}` }
    return { error: `"${query}" matches several pets; use one of these ids: ${found.map(p => `${p.key} (${p.displayName}, ${SOURCE_LABEL[p.source]})`).join('; ')}` }
  }

  /** Split "<pet> <rest>" where the pet name may itself contain spaces: the longest prefix that names one pet. */
  function splitPet(text) {
    const words = text.trim().split(/\s+/)
    for (let n = words.length; n >= 1; n--) {
      const r = resolvePet(words.slice(0, n).join(' '))
      if (r.pet) return { pet: r.pet, rest: words.slice(n).join(' ') }
    }
    return { ...resolvePet(words[0]), rest: words.slice(1).join(' ') }
  }

  function openPetChat(invocation, prompt) {
    installSkill()
    const attachments = invocation.attachments
      .filter(a => a?.type === 'image' && a.attachment)
      .map(a => a.attachment)
    emit('pet-chat', { prompt, sessionId: invocation.agent.session.id, attachments })
  }

  function petCommand(invocation) {
    const raw = invocation.rawInput.trim()
    const [verb = '', ...restWords] = raw.split(/\s+/)
    const rest = restWords.join(' ')
    const images = invocation.attachments.filter(a => a?.type === 'image').length
    switch (verb.toLowerCase()) {
      case '':
        saveSettings({ visible: !settings.visible })
        return { kind: 'success', text: settings.visible ? 'Pet is awake.' : 'Pet tucked away. /pet wakes it again.' }
      case 'show': case 'wake':
        saveSettings({ visible: true }); return { kind: 'success', text: 'Pet is awake.' }
      case 'hide': case 'tuck':
        saveSettings({ visible: false }); return { kind: 'success', text: 'Pet tucked away. /pet wakes it again.' }
      case 'help':
        return { kind: 'success', text: PET_USAGE.split('\n').join(' · ') }
      case 'list': {
        // Command results show as one line: names only, ▸ on the active pet, the source only when a name repeats.
        const current = selectedPet()?.key
        const pets = library.list()
        const repeated = (p) => pets.filter(q => q.displayName === p.displayName).length > 1
        return { kind: 'success', text: pets.map(p =>
          `${p.key === current ? '▸ ' : ''}${p.displayName}${repeated(p) ? ` (${SOURCE_LABEL[p.source]})` : ''}${p.rows === 9 ? ' (no look directions)' : ''}`).join(' · ') }
      }
      case 'use': case 'select': {
        const r = resolvePet(rest)
        if (!r.pet) return { kind: 'error', text: r.error }
        saveSettings({ petKey: r.pet.key, visible: true })
        return { kind: 'success', text: `${r.pet.displayName} is now your pet.` }
      }
      case 'create': case 'new': case 'hatch': {
        if (!rest && images === 0) return { kind: 'error', text: 'Describe the pet or attach a reference image. Usage: /pet create <description>' }
        openPetChat(invocation, `Use the hatch-pet skill to create a new pet: ${rest || 'copy the character in the attached reference image'}`)
        return { kind: 'success', text: 'Opening a Pets chat to hatch your pet…' }
      }
      case 'repair': case 'fix': case 'redraw': {
        const r = splitPet(rest)
        if (!r.pet) return { kind: 'error', text: r.error }
        const sheet = r.pet.spritesheetPath
        const work = join(library.workDir, r.pet.id)
        const prompt = r.pet.source === 'created' && existsSync(join(work, 'strips'))
          ? `Use the hatch-pet skill in Repair mode for "${r.pet.displayName}" (id ${r.pet.id}, working files ${work}): ${r.rest || 'review every row and fix whatever fails the checks'}`
          : `Use the hatch-pet skill to repair the pet "${r.pet.displayName}". It has no working files: use its current sheet ${sheet} as the identity reference, fix this: ${r.rest || 'whatever fails the checks'}, and install the result as a created pet with id ${r.pet.id}.`
        openPetChat(invocation, prompt)
        return { kind: 'success', text: `Opening a Pets chat to repair ${r.pet.displayName}…` }
      }
      case 'upgrade': {
        const r = resolvePet(rest)
        if (!r.pet) return { kind: 'error', text: r.error }
        if (r.pet.rows === 11) return { kind: 'success', text: `${r.pet.displayName} already has all 16 look directions.` }
        openPetChat(invocation, `Use the hatch-pet skill in Upgrade mode for "${r.pet.displayName}": keep rows 0-8 of ${r.pet.spritesheetPath} unchanged (pet-pack --from-sheet), generate only look-cardinals, look-a and look-b, and install it as a created pet with id ${r.pet.id}.`)
        return { kind: 'success', text: `Opening a Pets chat to upgrade ${r.pet.displayName}…` }
      }
      default:
        // Hatching costs image generation, so it never starts from a typo: only an explicit `create` does.
        return { kind: 'error', text: `Unknown /pet subcommand "${verb}". ${PET_USAGE.split('\n').join(' · ')}` }
    }
  }

  ctx.inject(['commands'], (scope) => {
    scope.effect(() => scope.commands.register({
      definitionId: 'dsh-pets/pet',
      name: 'pet',
      description: 'Wake or tuck away the pet · create, repair, upgrade, use, list',
      input: { hint: '[create <description> | repair <pet> <fix> | upgrade <pet> | use <pet> | list | help]' },
      handler: (invocation) => {
        try { return petCommand(invocation) } catch (error) {
          return { kind: 'error', text: error instanceof Error ? error.message : String(error) }
        }
      },
    }), 'dsh-pets: /pet command')
  })

  route('remove', ['POST'], async (request) => {
    const body = await request.json()
    const removed = library.remove(String(body.key))
    if (removed && settings.petKey === body.key) saveSettings({ petKey: DEFAULT_PET })
    publish()
    emit('library')
    return json({ ok: removed })
  })

  route('rename', ['POST'], async (request) => {
    const body = await request.json()
    const pet = library.rename(String(body.key), String(body.displayName ?? ''))
    publish()
    emit('library')
    return json({ ok: pet !== undefined })
  })

  route('events', ['GET'], async (request) => {
    const after = Number(new URL(request.url).searchParams.get('after') ?? seq)
    const pending = () => events.filter(e => e.seq > after)
    if (pending().length === 0 && !disposed) {
      await new Promise((resolve) => {
        const wake = () => { clearTimeout(timeout); resolve() }
        const timeout = setTimeout(() => { waiters.delete(wake); resolve() }, 25_000)
        waiters.add(wake)
        request.signal?.addEventListener('abort', wake, { once: true })
      })
    }
    return json({ ok: true, seq, events: pending() })
  })
}
