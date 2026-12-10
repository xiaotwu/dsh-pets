// DeepSeek Harness Pets — Host half.
// Owns the pet library (built-in, created, imported and linked pets), the
// persisted pet preferences, the activity snapshot the browser reports, and the
// native macOS floating window ("Mini") that shows the pet above other apps.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, watch, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActivityTracker } from './activity.js'
import { PetLibrary, inspectSheetFile } from './library.js'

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
 * @param {{ dataDir?: string, linkedDir?: string, autoStartMini?: boolean }} config
 */
export function apply(ctx, config = {}) {
  const log = typeof ctx.logger === 'function' ? ctx.logger('pets') : console
  const dataDir = config.dataDir || join(homedir(), '.dsh', 'pets')
  mkdirSync(dataDir, { recursive: true })
  const library = new PetLibrary({ dataDir, builtinDir: BUILTIN_DIR, linkedDir: config.linkedDir })
  let migrated = {}
  try { migrated = library.migrateLegacy() } catch (error) { log.warn?.('pets: could not migrate the old pet folders', error) }
  mkdirSync(library.importDir, { recursive: true })
  mkdirSync(library.workDir, { recursive: true })

  const settingsFile = join(dataDir, 'settings.json')
  const stateFile = join(dataDir, 'mini-state.json')
  const actionsFile = join(dataDir, 'mini-actions.jsonl')
  let settings = { ...DEFAULT_SETTINGS, ...readJson(settingsFile, {}) }
  // Keys of linked pets were `codex:<id>` before 1.1.
  if (String(settings.petKey).startsWith('codex:')) migrated[settings.petKey] = `linked:${settings.petKey.slice(6)}`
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
  /** When an app window last polled for events: windows poll continuously while they are open. */
  let lastPoll = 0
  const windowOpen = () => waiters.size > 0 || Date.now() - lastPoll < 30_000
  const events = []
  const waiters = new Set()
  function emit(type, payload = {}) {
    events.push({ seq: ++seq, type, ...payload })
    if (events.length > 100) events.splice(0, events.length - 100)
    for (const wake of waiters) wake()
    waiters.clear()
  }

  // Created pets from before 1.2 hold a single HD (3072-wide) sheet, which apps that read the
  // standard sizes reject: keep it as spritesheet@2x.png and write the standard sheet beside it.
  ctx.effect(() => {
    if (process.platform !== 'darwin' || !existsSync(PACK_BIN)) return
    let names = []
    try { names = readdirSync(library.createdDir) } catch { return }
    for (const name of names) {
      if (name.startsWith('.') || name === 'dsh-image-gen') continue
      const sheet = join(library.createdDir, name, 'spritesheet.png')
      const hd = join(library.createdDir, name, 'spritesheet@2x.png')
      try {
        if (!existsSync(sheet) || existsSync(hd) || inspectSheetFile(sheet).width !== 3072) continue
        renameSync(sheet, hd)
      } catch { continue }
      const child = spawn(PACK_BIN, ['--downscale', hd, '--to', sheet], { stdio: 'ignore' })
      const undo = () => { if (!existsSync(sheet)) try { renameSync(hd, sheet) } catch {} }
      child.on('error', undo)
      child.on('exit', code => {
        if (code !== 0) { undo(); log.warn?.(`pets: could not write the standard sheet for ${name}`); return }
        publish(); emit('library')
      })
    }
  }, 'dsh-pets: standard sheets for HD pets')

  // Reference images forwarded by /pet wait in .work/_incoming until a hatch-pet run copies them into its
  // refs/; clear the ones older than a week. Pets' own working files are kept: they are what Repair reuses.
  try {
    const incoming = join(library.workDir, '_incoming')
    const weekAgo = Date.now() - 7 * 24 * 3600_000
    for (const name of existsSync(incoming) ? readdirSync(incoming) : []) {
      const file = join(incoming, name)
      if (statSync(file).mtimeMs < weekAgo) rmSync(file, { force: true, recursive: true })
    }
  } catch (error) { log.warn?.('pets: could not clear old reference images', error) }

  // A pet hatched or repaired in the Pets workspace lands in created/<id>/ by pet-pack, outside any
  // route: watch for its pet.json / sprite sheet so the library and the visible pet update at once.
  ctx.effect(() => {
    let timer
    let watcher
    try {
      watcher = watch(library.createdDir, { recursive: true }, (_event, file) => {
        const name = String(file ?? '')
        if (name.startsWith('.') || name.startsWith('dsh-image-gen') || !/(^|\/)[^/]+\/(pet\.json|spritesheet(@2x)?\.[a-z]+)$/.test(name)) return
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
    const startedAt = Date.now()
    child.stderr?.on('data', chunk => { log.debug?.(`pet-mini: ${String(chunk).trim()}`) })
    child.on('exit', () => {
      if (mini === child) mini = undefined
      // Restart after any exit we did not ask for (crash, or killed from outside), with backoff.
      if (disposed || child.dshStopping) return
      // Only crashes in a row count against the limit: a window that ran for a minute starts afresh.
      if (Date.now() - startedAt > 60_000) restarts = 0
      if (restarts++ < 5) setTimeout(startMini, 1000 * restarts)
    })
    child.on('error', (error) => { log.warn?.('pets: cannot start pet-mini', error) })
  }
  /** Bring the floating window back when the pet is shown again, even after it gave up restarting. */
  function ensureMini() {
    if (!settings.visible) return
    restarts = 0
    startMini()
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
    pets: library.list().map(({ spritesheetPath, standardSpritesheetPath, ...pet }) => pet),
    linkedDir: library.linkedDir,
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
    ensureMini()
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
    tracker.lang = next.lang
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
    return json({ ok: true, skipped, pets: pets.map(({ spritesheetPath, standardSpritesheetPath, ...pet }) => pet) })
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
  // `/pet` alone wakes or tucks away the pet. Its subcommands reach everything else from any
  // chat: create, repair or upgrade a pet in a fresh Pets chat (the browser opens it), switch, list, rename,
  // size, display mode, show, hide. Replies follow the app language and fit on one line.
  const PET_TEXT = {
    en: {
      usage: '/pet — wake or tuck away · create <description> (attach images to copy a character) · repair [pet] <what to fix> · upgrade [pet] · use <pet> · rename [pet] <new name> · size <50-200> · mode app|all · list · show · hide',
      awake: 'Pet is awake.', tucked: 'Pet tucked away. /pet wakes it again.',
      now: (n) => `${n} is now your pet.`, renamed: (a, b) => `${a} is now called ${b}.`,
      size: (n) => `Pet size ${n}%.`, mode: (m) => m === 'app' ? 'The pet now stays inside DeepSeek Harness.' : 'The pet now floats above every app.',
      noFloat: 'The floating pet needs macOS; it stays inside DeepSeek Harness.',
      hatching: 'Opening a Pets chat to hatch your pet…', repairing: (n) => `Opening a Pets chat to repair ${n}…`,
      upgrading: (n) => `Opening a Pets chat to upgrade ${n}…`, upgraded: (n) => `${n} already has all 16 look directions.`,
      needCreate: 'Describe the pet or attach a reference image: /pet create <description>',
      needName: 'Name a pet: ', noPet: (q) => `No pet named "${q}". Pets: `, many: (q) => `"${q}" matches several pets; use one of: `,
      readOnly: (n, s) => `${n} is a ${s} pet and cannot be renamed here.`, badSize: 'Size must be between 50 and 200.',
      badMode: 'Use /pet mode app (inside DeepSeek Harness) or /pet mode all (above every app).',
      noWindow: 'Open the DeepSeek Harness window first: the Pets chat opens there.',
      unknown: (v) => `Unknown /pet subcommand "${v}". `, noLook: 'no look directions', source: { builtin: 'Built-in', created: 'Created', imported: 'Imported', linked: 'Linked' },
    },
    zh: {
      usage: '/pet — 唤醒或收起 · create <描述>（附图可复刻角色）· repair [宠物] <要修的地方> · upgrade [宠物] · use <宠物> · rename [宠物] <新名字> · size <50-200> · mode app|all · list · show · hide',
      awake: '宠物已唤醒。', tucked: '宠物已收起，再输入 /pet 可唤醒。',
      now: (n) => `已切换为「${n}」。`, renamed: (a, b) => `「${a}」已改名为「${b}」。`,
      size: (n) => `宠物大小 ${n}%。`, mode: (m) => m === 'app' ? '宠物现在只在 DeepSeek Harness 内显示。' : '宠物现在悬浮在所有应用之上。',
      noFloat: '悬浮宠物仅支持 macOS，仍在 DeepSeek Harness 内显示。',
      hatching: '正在打开 Pets 对话孵化宠物…', repairing: (n) => `正在打开 Pets 对话修复「${n}」…`,
      upgrading: (n) => `正在打开 Pets 对话升级「${n}」…`, upgraded: (n) => `「${n}」已经有 16 个视线方向了。`,
      needCreate: '请描述宠物或附上参考图：/pet create <描述>',
      needName: '请指定宠物：', noPet: (q) => `没有名为「${q}」的宠物。现有：`, many: (q) => `「${q}」对应多个宠物，请用其中之一：`,
      readOnly: (n, s) => `「${n}」是${s}宠物，不能在这里改名。`, badSize: '大小需在 50 到 200 之间。',
      badMode: '用 /pet mode app（只在 DeepSeek Harness 内）或 /pet mode all（悬浮在所有应用之上）。',
      noWindow: '请先打开 DeepSeek Harness 窗口，Pets 对话会在那里打开。',
      unknown: (v) => `未知的 /pet 子命令「${v}」。`, noLook: '无视线方向', source: { builtin: '内置', created: '自制', imported: '已导入', linked: '关联' },
    },
  }
  const petText = () => (String(activity.lang).toLowerCase().startsWith('zh') ? PET_TEXT.zh : PET_TEXT.en)

  /** How a pet is written in replies: its name, plus its source when another pet has the same name. */
  function petLabel(pet, pets = library.list()) {
    const twin = pets.some(p => p.key !== pet.key && p.displayName === pet.displayName)
    return twin ? `${pet.displayName} (${petText().source[pet.source]})` : pet.displayName
  }

  /**
   * One pet from what the user typed: a key (`linked:arknights-endfield-si`), `<source>:<name>`, a label as
   * /pet list shows it (`祀 (Linked)`), an exact name or id, or else a unique partial match.
   */
  function resolvePet(query, { exactOnly = false } = {}) {
    const t = petText()
    const pets = library.list()
    const q = String(query ?? '').trim().toLowerCase()
    if (!q) return { error: t.needName + pets.map(p => petLabel(p, pets)).join(' · ') }
    const SOURCE_ALIASES = { builtin: ['builtin', 'built-in', '内置'], created: ['created', '自制'], imported: ['imported', '已导入', '导入'], linked: ['linked', '关联', 'codex'] }
    const sourceOf = (word) => Object.keys(SOURCE_ALIASES).find(k => SOURCE_ALIASES[k].includes(word.trim().toLowerCase()))
    let name = q
    let source
    const prefixed = /^([^:\s]+):(.+)$/.exec(q)
    const labelled = /^(.+?)\s*[(（]([^)）]+)[)）]$/.exec(q)
    if (prefixed && sourceOf(prefixed[1])) { source = sourceOf(prefixed[1]); name = prefixed[2].trim() } else if (labelled && sourceOf(labelled[2])) { source = sourceOf(labelled[2]); name = labelled[1].trim() }
    const pool = pets.filter(p => source === undefined || p.source === source)
    const exact = pool.filter(p => p.key.toLowerCase() === q || p.displayName.toLowerCase() === name || p.id === name)
    const found = exact.length > 0 || exactOnly ? exact : pool.filter(p => p.displayName.toLowerCase().includes(name) || p.id.includes(name))
    if (found.length === 1) return { pet: found[0] }
    if (found.length === 0) return { error: t.noPet(query) + pets.map(p => petLabel(p, pets)).join(' · ') }
    return { ambiguous: true, error: t.many(query) + found.map(p => `${petLabel(p, pets)} → ${p.key}`).join(' · ') }
  }

  /**
   * "<pet> <rest>", where the pet may be omitted (the current pet) and its name may contain spaces.
   * Only an exact name, id or key counts here, so a word of <rest> never picks a pet by accident.
   */
  function splitPet(text) {
    const words = text.trim().split(/\s+/).filter(Boolean)
    for (let n = Math.min(words.length, 4); n >= 1; n--) {
      const r = resolvePet(words.slice(0, n).join(' '), { exactOnly: true })
      if (r.pet) return { pet: r.pet, rest: words.slice(n).join(' ') }
      if (r.ambiguous) return { error: r.error, rest: words.slice(n).join(' ') }
    }
    const current = selectedPet()
    return current ? { pet: current, rest: words.join(' ') } : { ...resolvePet(words[0] ?? ''), rest: words.slice(1).join(' ') }
  }

  function openPetChat(invocation, prompt) {
    // The Pets chat is opened by an app window; without one the request would go nowhere.
    if (!windowOpen()) throw new Error(petText().noWindow)
    installSkill()
    const attachments = invocation.attachments
      .filter(a => a?.type === 'image' && a.attachment)
      .map(a => a.attachment)
    emit('pet-chat', { prompt, sessionId: invocation.agent.session.id, attachments })
  }

  function petCommand(invocation) {
    const t = petText()
    const raw = invocation.rawInput.trim()
    const [verb = '', ...restWords] = raw.split(/\s+/)
    const rest = restWords.join(' ')
    const images = invocation.attachments.filter(a => a?.type === 'image').length
    const ok = (text) => ({ kind: 'success', text })
    const bad = (text) => ({ kind: 'error', text })
    switch (verb.toLowerCase()) {
      case '':
        saveSettings({ visible: !settings.visible })
        ensureMini()
        return ok(settings.visible ? t.awake : t.tucked)
      case 'show': case 'wake':
        saveSettings({ visible: true }); ensureMini(); return ok(t.awake)
      case 'hide': case 'tuck':
        saveSettings({ visible: false }); return ok(t.tucked)
      case 'help': case '?':
        return ok(t.usage)
      case 'list': case 'ls': {
        const current = selectedPet()?.key
        const pets = library.list()
        return ok(pets.map(p => `${p.key === current ? '▸ ' : ''}${petLabel(p, pets)}${p.rows === 9 ? ` [${t.noLook}]` : ''}`).join(' · '))
      }
      case 'use': case 'select': case 'switch': {
        const r = resolvePet(rest)
        if (!r.pet) return bad(r.error)
        saveSettings({ petKey: r.pet.key, visible: true })
        ensureMini()
        return ok(t.now(petLabel(r.pet)))
      }
      case 'rename': {
        const words = rest.split(/\s+/).filter(Boolean)
        // "<pet> <new name>" when the first words are exactly a pet's name, id or key (never a partial
        // match, so a word of the new name cannot pick another pet); otherwise the current pet.
        let target = selectedPet(), newName = rest
        for (let n = Math.min(words.length - 1, 4); n >= 1; n--) {
          const r = resolvePet(words.slice(0, n).join(' '), { exactOnly: true })
          if (r.ambiguous) return bad(r.error)
          if (r.pet) { target = r.pet; newName = words.slice(n).join(' '); break }
        }
        if (!target || !newName) return bad(t.needName + library.list().map(p => petLabel(p)).join(' · '))
        if (!target.removable) return bad(t.readOnly(target.displayName, t.source[target.source]))
        const renamed = library.rename(target.key, newName)
        emit('library')
        return ok(t.renamed(target.displayName, renamed?.displayName ?? newName))
      }
      case 'size': {
        const n = Number(rest.replace('%', ''))
        if (!Number.isFinite(n) || n < 50 || n > 200) return bad(t.badSize)
        saveSettings({ scale: n / 100 }); return ok(t.size(Math.round(n)))
      }
      case 'mode': {
        const m = rest.toLowerCase()
        const display = ['app', 'in-app', 'inside'].includes(m) ? 'app' : ['all', 'global', 'float', 'everywhere'].includes(m) ? 'global' : undefined
        if (!display) return bad(t.badMode)
        if (display === 'global' && !miniSupported()) return bad(t.noFloat)
        saveSettings({ display }); ensureMini(); return ok(t.mode(display === 'app' ? 'app' : 'all'))
      }
      case 'create': case 'new': case 'hatch': {
        if (!rest && images === 0) return bad(t.needCreate)
        openPetChat(invocation, `Use the hatch-pet skill to create a new pet: ${rest || 'copy the character in the attached reference image'}`)
        return ok(t.hatching)
      }
      case 'repair': case 'fix': case 'redraw': {
        const r = splitPet(rest)
        if (!r.pet) return bad(r.error)
        const work = join(library.workDir, r.pet.id)
        const prompt = r.pet.source === 'created' && existsSync(join(work, 'strips'))
          ? `Use the hatch-pet skill in Repair mode for "${r.pet.displayName}" (id ${r.pet.id}, working files ${work}): ${r.rest || 'review every row and fix whatever fails the checks'}`
          : `Use the hatch-pet skill to repair the pet "${r.pet.displayName}". It has no working files: use its current sheet ${r.pet.spritesheetPath} as the identity reference, fix this: ${r.rest || 'whatever fails the checks'}, and install the result as a created pet with id ${r.pet.id}.`
        openPetChat(invocation, prompt)
        return ok(t.repairing(petLabel(r.pet)))
      }
      case 'upgrade': {
        const r = rest ? resolvePet(rest) : { pet: selectedPet() }
        if (!r.pet) return bad(r.error ?? t.needName)
        if (r.pet.rows === 11) return ok(t.upgraded(petLabel(r.pet)))
        openPetChat(invocation, `Use the hatch-pet skill in Upgrade mode for "${r.pet.displayName}": keep rows 0-8 of ${r.pet.spritesheetPath} unchanged (pet-pack --from-sheet), generate only look-cardinals, look-a and look-b, and install it as a created pet with id ${r.pet.id}.`)
        return ok(t.upgrading(petLabel(r.pet)))
      }
      default:
        // Hatching costs image generation, so it never starts from a typo: only an explicit `create` does.
        return bad(t.unknown(verb) + t.usage)
    }
  }

  ctx.inject(['commands'], (scope) => {
    scope.effect(() => scope.commands.register({
      definitionId: 'dsh-pets/pet',
      name: 'pet',
      description: 'Wake or tuck away the pet · create, repair, upgrade, use, rename, size, mode, list',
      input: { hint: '[create <description> | repair [pet] <fix> | upgrade [pet] | use <pet> | list | help]' },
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

  // Every open app window long-polls here and gets every event. An event that must run once (a new chat,
  // a Pets chat) is claimed by the first window that asks.
  const claimed = new Set()
  route('claim', ['POST'], async (request) => {
    const body = await request.json()
    const n = Number(body.seq)
    if (!Number.isInteger(n) || claimed.has(n)) return json({ ok: true, claimed: false })
    claimed.add(n)
    for (const old of claimed) if (old <= seq - 200) claimed.delete(old)
    return json({ ok: true, claimed: true })
  })

  route('events', ['GET'], async (request) => {
    lastPoll = Date.now()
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
    lastPoll = Date.now()
    return json({ ok: true, seq, events: pending() })
  })
}
