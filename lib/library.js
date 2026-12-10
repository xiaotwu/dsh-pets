// Pet library: built-in, created and imported pets, plus linked pets read in place from a compatible pets folder.
// Pet folder layout: <dir>/<id>/{pet.json, spritesheet.webp|png}.
// pet.json: { id, displayName, description, spritesheetPath, spriteVersionNumber? }
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'

export const MAX_SPRITE_BYTES = 20 * 1024 * 1024
export const MAX_ZIP_BYTES = 40 * 1024 * 1024
export const IMAGE_TYPES = { '.webp': 'image/webp', '.png': 'image/png' }

/** v1: 8x9 cells of 192x208 (1536x1872). v2 adds two 16-direction look rows (1536x2288). */
export const COLUMNS = 8

/** The compatible desktop app's pets folder, linked in place (its home may be moved with CODEX_HOME). */
export function linkedPetsDir() {
  const home = process.env.CODEX_HOME?.trim() || join(homedir(), '.codex')
  return join(home, 'pets')
}

export function sanitizeId(value, fallback = 'custom-pet') {
  const id = String(value ?? '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  return id || fallback
}

function inside(base, target) {
  const rel = relative(resolve(base), resolve(target))
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

/** Read pixel dimensions of a PNG or WebP buffer without decoding it. */
export function imageSize(buf) {
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
  }
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16)
    if (chunk === 'VP8X') {
      return { type: 'webp', width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) }
    }
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21)
      return { type: 'webp', width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) }
    }
    if (chunk === 'VP8 ') {
      return { type: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
    }
  }
  return undefined
}

/**
 * Validate a sprite sheet against the pet sheet format and derive its grid.
 * Accepts any 8-column sheet whose cells keep the 192:208 aspect (HD sheets included).
 */
export function inspectSheet(buf, byteLength = buf.length) {
  const size = imageSize(buf)
  if (size === undefined) throw new Error('Sprite sheet must be a PNG or WebP image')
  if (byteLength > MAX_SPRITE_BYTES) throw new Error('Sprite sheet is larger than 20 MiB')
  const cellWidth = size.width / COLUMNS
  if (!Number.isInteger(cellWidth) || cellWidth < 32) {
    throw new Error(`Sprite sheet width ${size.width}px is not 8 equal columns`)
  }
  const cellHeight = Math.round(cellWidth * 208 / 192)
  const rows = size.height / cellHeight
  if (rows !== 9 && rows !== 11) {
    throw new Error(`Expected 9 or 11 rows of ${cellWidth}x${cellHeight} cells (e.g. 1536x1872 or 1536x2288); got ${size.width}x${size.height}`)
  }
  return { ...size, cellWidth, cellHeight, rows, spriteVersionNumber: rows === 11 ? 2 : 1 }
}

/**
 * Inspect a sheet on disk from its first bytes: the size is in the PNG / WebP header, so the library never
 * reads whole sheets (several MB each) just to list pets.
 */
export function inspectSheetFile(path) {
  const st = statSync(path)
  const head = Buffer.alloc(64)
  const fd = openSync(path, 'r')
  let n
  try { n = readSync(fd, head, 0, head.length, 0) } finally { closeSync(fd) }
  return { ...inspectSheet(head.subarray(0, n), st.size), mtimeMs: st.mtimeMs }
}

function readManifest(dir) {
  const file = join(dir, 'pet.json')
  if (!existsSync(file)) return undefined
  try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return undefined }
}

/** Parse one pet folder; returns undefined when it does not follow the pet folder layout. */
export function parsePetDir(dir, source) {
  const manifest = readManifest(dir)
  if (manifest === undefined || typeof manifest !== 'object') return undefined
  const sheetName = typeof manifest.spritesheetPath === 'string' ? manifest.spritesheetPath : 'spritesheet.webp'
  let sheet = resolve(dir, sheetName)
  if (!inside(dir, sheet) || !existsSync(sheet) || IMAGE_TYPES[extname(sheet).toLowerCase()] === undefined) return undefined
  // A created pet keeps the standard sheet in spritesheetPath (what other apps read) and an HD copy
  // next to it as <name>@2x.<ext>; render the HD copy when it is there.
  const standardPath = sheet
  const ext = extname(sheet)
  const hd = `${sheet.slice(0, -ext.length)}@2x${ext}`
  let info
  try {
    if (existsSync(hd)) {
      info = inspectSheetFile(hd)
      sheet = hd
    } else info = inspectSheetFile(sheet)
  } catch { return undefined }
  const folder = basename(dir)
  const id = sanitizeId(manifest.id || folder)
  return {
    key: `${source}:${id}`,
    id,
    source,
    displayName: String(manifest.displayName || manifest.name || folder).slice(0, 60),
    description: String(manifest.description || '').slice(0, 280),
    spritesheetPath: sheet,
    /** The sheet pet.json names, which other apps read; the same file as spritesheetPath unless an HD copy exists. */
    standardSpritesheetPath: standardPath,
    mediaType: IMAGE_TYPES[extname(sheet).toLowerCase()],
    width: info.width,
    height: info.height,
    rows: info.rows,
    columns: COLUMNS,
    cellWidth: info.cellWidth,
    cellHeight: info.cellHeight,
    spriteVersionNumber: info.spriteVersionNumber,
    revision: Math.round(info.mtimeMs),
    removable: source === 'imported' || source === 'created',
  }
}

function scan(root, source) {
  if (!root || !existsSync(root)) return []
  let names = []
  try { names = readdirSync(root) } catch { return [] }
  const pets = []
  for (const name of names.sort()) {
    const dir = join(root, name)
    try { if (!statSync(dir).isDirectory()) continue } catch { continue }
    const pet = parsePetDir(dir, source)
    if (pet !== undefined) pets.push(pet)
  }
  return pets
}

export class PetLibrary {
  /**
   * @param {{ dataDir: string, builtinDir: string, linkedDir?: string }} options
   */
  constructor(options) {
    this.dataDir = options.dataDir
    this.builtinDir = options.builtinDir
    this.linkedDir = options.linkedDir || linkedPetsDir()
    /** Pets added with Import. */
    this.importDir = join(this.dataDir, 'imported')
    /** The "Pets" workspace for Create: finished pets at `<id>/`, working files at `.work/<id>/`. */
    this.createdDir = join(this.dataDir, 'created')
    this.workDir = join(this.createdDir, '.work')
  }

  list() {
    return [
      ...scan(this.builtinDir, 'builtin'),
      ...scan(this.createdDir, 'created'),
      ...scan(this.importDir, 'imported'),
      ...scan(this.linkedDir, 'linked'),
    ]
  }

  /**
   * Move the pre-0.9 layout (everything under `pets/`) into `imported/` and `created/`. A pet with build
   * files in `pets/.pet-build/<id>` was made with Create. Idempotent; returns a map of renamed pet keys.
   * @returns {Record<string, string>}
   */
  migrateLegacy() {
    const legacy = join(this.dataDir, 'pets')
    const renamed = {}
    if (!existsSync(legacy)) return renamed
    const legacyWork = join(legacy, '.pet-build')
    const move = (from, to) => {
      if (!existsSync(from) || existsSync(to)) return false
      mkdirSync(resolve(to, '..'), { recursive: true })
      renameSync(from, to)
      return true
    }
    for (const name of readdirSync(legacy)) {
      const from = join(legacy, name)
      if (name.startsWith('.') || name === 'dsh-image-gen') continue
      const pet = parsePetDir(from, 'imported')
      if (pet === undefined) continue
      const created = existsSync(join(legacyWork, name))
      if (move(from, join(created ? this.createdDir : this.importDir, name)) && created) {
        renamed[`imported:${pet.id}`] = `created:${pet.id}`
      }
    }
    if (existsSync(legacyWork)) for (const name of readdirSync(legacyWork)) move(join(legacyWork, name), join(this.workDir, name))
    const raw = join(legacy, 'dsh-image-gen')
    if (existsSync(raw)) {
      const dest = join(this.createdDir, 'dsh-image-gen')
      mkdirSync(dest, { recursive: true })
      for (const name of readdirSync(raw)) move(join(raw, name), join(dest, name))
      try { rmdirSync(raw) } catch { /* not empty */ }
    }
    try { rmdirSync(legacyWork) } catch { /* not empty */ }
    try { rmdirSync(legacy) } catch { /* not empty */ }
    return renamed
  }

  find(key) {
    return this.list().find(pet => pet.key === key)
  }

  uniqueId(base) {
    let id = sanitizeId(base)
    let n = 2
    while (existsSync(join(this.importDir, id)) || existsSync(join(this.createdDir, id))) id = `${sanitizeId(base)}-${n++}`
    return id
  }

  /** Write a validated pet into the imported library and return it. */
  writePet({ id, displayName, description, sheet, ext, hdSheet }) {
    const info = inspectSheet(sheet)
    if (hdSheet !== undefined) inspectSheet(hdSheet)
    const petId = this.uniqueId(id || displayName)
    const tmp = join(this.importDir, `.${petId}.tmp-${process.pid}`)
    mkdirSync(tmp, { recursive: true })
    const sheetName = `spritesheet${ext}`
    writeFileSync(join(tmp, sheetName), sheet)
    if (hdSheet !== undefined) writeFileSync(join(tmp, `spritesheet@2x${ext}`), hdSheet)
    const manifest = {
      id: petId,
      displayName: String(displayName || petId).slice(0, 60),
      description: String(description || '').slice(0, 280),
      spritesheetPath: sheetName,
      spriteVersionNumber: info.spriteVersionNumber,
    }
    writeFileSync(join(tmp, 'pet.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    const dest = join(this.importDir, petId)
    renameSync(tmp, dest)
    return parsePetDir(dest, 'imported')
  }

  /** Import a pet folder (pet.json + sprite sheet) by copying it. */
  importFolder(dir) {
    const source = resolve(String(dir).replace(/^~(?=$|\/)/, homedir()))
    const parsed = parsePetDir(source, 'imported')
    if (parsed === undefined) throw new Error(`${source} is not a pet folder (pet.json + sprite sheet)`)
    return this.writePet({
      id: parsed.id,
      displayName: parsed.displayName,
      description: parsed.description,
      // A folder with an HD copy keeps both: the standard sheet stays what pet.json names.
      sheet: readFileSync(parsed.standardSpritesheetPath),
      hdSheet: parsed.standardSpritesheetPath === parsed.spritesheetPath ? undefined : readFileSync(parsed.spritesheetPath),
      ext: extname(parsed.standardSpritesheetPath).toLowerCase(),
    })
  }

  /**
   * Import from one pasted source:
   * - a pet gallery (codex-pets.net) pet or collection link, or a bare pet id;
   * - a GitHub repository / folder / blob link (every pet folder inside, up to 40);
   * - a direct https link to a pet kit (.zip), .png or .webp;
   * - a local path to a pet folder or file.
   * Pets whose id is already in the library are skipped.
   * @param {string} raw
   * @param {typeof fetch} [fetchImpl]
   * @returns {Promise<{ pets: object[], skipped: string[] }>}
   */
  async importSource(raw, fetchImpl = fetch) {
    const source = String(raw ?? '').trim()
    if (!source) throw new Error('Paste a pet gallery link or id, a GitHub repository link, or a file path')
    const existing = () => new Set(scan(this.importDir, 'imported').map(p => p.id))
    const done = { pets: [], skipped: [] }
    const add = (pet) => { if (pet) done.pets.push(pet) }

    // Local path
    if (/^(~|\/|\.{1,2}\/)/.test(source)) {
      const path = resolve(source.replace(/^~(?=$|\/)/, homedir()))
      if (!existsSync(path)) throw new Error(`${path} does not exist`)
      if (statSync(path).isDirectory()) {
        const folders = existsSync(join(path, 'pet.json')) ? [path]
          : readdirSync(path).map(name => join(path, name)).filter(dir => existsSync(join(dir, 'pet.json')))
        for (const dir of folders) {
          const pet = parsePetDir(dir, 'imported')
          if (pet === undefined) continue
          if (existing().has(pet.id)) done.skipped.push(pet.id)
          else add(this.importFolder(dir))
        }
      } else {
        add(this.importUpload({ fileName: basename(path), data: readFileSync(path) }))
      }
      if (done.pets.length === 0 && done.skipped.length === 0) throw new Error(`No pet found in ${path}`)
      return done
    }

    const get = async (url, what) => {
      const response = await fetchImpl(url, { headers: { 'user-agent': 'dsh-pets', accept: '*/*' }, signal: AbortSignal.timeout(60_000) })
      if (!response.ok) {
        const detail = await response.json().then(b => b?.error ?? b?.message).catch(() => undefined)
        throw new Error(response.status === 404 ? `${what}: not found${detail ? ` (${detail})` : ''}` : `${what} failed (HTTP ${response.status}${detail ? `: ${detail}` : ''})`)
      }
      return response
    }
    const bytes = async (url, what) => {
      const buf = Buffer.from(await (await get(url, what)).arrayBuffer())
      if (buf.length > MAX_ZIP_BYTES) throw new Error(`${what} is larger than 40 MiB`)
      return buf
    }

    let url
    try { url = new URL(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(source) ? `https://codex-pets.net/pets/${source}` : source) } catch {
      throw new Error('Not a link, pet id or path')
    }
    if (url.protocol !== 'https:') throw new Error('Only https links are supported')

    // Pet gallery: the same public endpoints its own command-line installer uses.
    if (url.hostname === 'codex-pets.net' || url.hostname.endsWith('.codex-pets.net')) {
      const parts = (url.pathname + url.hash.replace(/^#/, '/')).split('/').filter(Boolean)
      const api = 'https://codex-pets.net'
      const petIdx = parts.findIndex(p => p === 'pets' || p === 'pet' || p === 'p')
      const colIdx = parts.findIndex(p => p === 'collections' || p === 'collection' || p === 'c')
      let ids = []
      if (colIdx >= 0 && parts[colIdx + 1]) {
        const col = await (await get(`${api}/api/collections/${encodeURIComponent(parts[colIdx + 1])}`, 'Collection lookup')).json()
        ids = (col.pets ?? col.items ?? []).map(p => p.id ?? p.slug).filter(Boolean)
      } else {
        const id = petIdx >= 0 ? parts[petIdx + 1] : parts.at(-1)
        if (!id) throw new Error('Could not find a pet id in this pet gallery link')
        ids = [id]
      }
      for (const id of ids.slice(0, 40)) {
        if (existing().has(sanitizeId(id))) { done.skipped.push(id); continue }
        const share = await (await get(`${api}/api/pets/${encodeURIComponent(id)}/share-data`, `Pet ${id} lookup`)).json()
        const pet = share.pet ?? share
        const dl = new URL(pet.downloadUrl ?? `/api/pets/${encodeURIComponent(pet.id ?? id)}/download`, api)
        add(this.importZip(await bytes(dl.toString(), `Pet ${id} download`), {
          fileName: `${id}.codex-pet.zip`, displayName: pet.displayName ?? pet.name,
        }))
      }
      if (done.pets.length === 0 && done.skipped.length === 0) throw new Error('No pets found at this link')
      return done
    }

    // GitHub repository, folder or file link
    if (url.hostname === 'github.com') {
      const [owner, repo, kind, ref, ...rest] = url.pathname.split('/').filter(Boolean)
      if (!owner || !repo) throw new Error('Not a GitHub repository link')
      const name = repo.replace(/\.git$/, '')
      const branch = (kind === 'tree' || kind === 'blob') && ref ? ref : 'HEAD'
      const sub = (kind === 'tree' || kind === 'blob') ? rest.join('/') : ''
      const raw = (path) => `https://raw.githubusercontent.com/${owner}/${name}/${branch}/${path.split('/').map(encodeURIComponent).join('/')}`
      if (kind === 'blob' && /\.(zip|png|webp)$/i.test(sub)) {
        add(this.importUpload({ fileName: basename(sub), data: await bytes(raw(sub), 'Download') }))
        return done
      }
      const tree = await (await get(`https://api.github.com/repos/${owner}/${name}/git/trees/${encodeURIComponent(branch)}?recursive=1`, 'GitHub lookup')).json()
      const files = new Set((tree.tree ?? []).filter(e => e.type === 'blob').map(e => e.path))
      const dirs = [...files].filter(p => /(^|\/)pet\.json$/.test(p) && (!sub || p === `${sub}/pet.json` || p.startsWith(`${sub}/`)))
        .map(p => p.slice(0, -'pet.json'.length).replace(/\/$/, ''))
      if (dirs.length === 0) throw new Error('No pet folders (pet.json + sprite sheet) in this repository')
      for (const dir of dirs.slice(0, 40)) {
        const prefix = dir ? `${dir}/` : ''
        const manifest = JSON.parse((await bytes(raw(`${prefix}pet.json`), 'pet.json')).toString('utf8'))
        const id = sanitizeId(manifest.id || basename(dir) || name)
        if (existing().has(id)) { done.skipped.push(id); continue }
        const sheetPath = typeof manifest.spritesheetPath === 'string' ? `${prefix}${manifest.spritesheetPath.replace(/^\.\//, '')}`
          : [...files].find(f => f.startsWith(prefix) && /spritesheet\.(webp|png)$/i.test(f))
        if (!sheetPath || !files.has(sheetPath)) { done.skipped.push(id); continue }
        const sheet = await bytes(raw(sheetPath), `${id} sprite sheet`)
        add(this.writePet({ id, displayName: manifest.displayName, description: manifest.description, sheet, ext: extname(sheetPath).toLowerCase() }))
      }
      return done
    }

    // Any other direct file link
    if (/\.(zip|png|webp)$/i.test(url.pathname)) {
      add(this.importUpload({ fileName: basename(url.pathname), data: await bytes(url.toString(), 'Download') }))
      return done
    }
    throw new Error('Unsupported link. Use a pet gallery link, GitHub, a direct .zip/.png/.webp link, or a local path')
  }

  /**
   * Import an uploaded file: a pet kit (a zip holding pet.json), or a bare PNG/WebP sheet.
   * @param {{ fileName: string, data: Buffer, displayName?: string, description?: string }} upload
   */
  importUpload(upload) {
    const name = String(upload.fileName || 'pet')
    const ext = extname(name).toLowerCase()
    if (ext === '.zip' || isZip(upload.data)) return this.importZip(upload.data, upload)
    const size = imageSize(upload.data)
    if (size === undefined) throw new Error('Choose a pet kit (.zip) or a PNG/WebP sprite sheet')
    const stem = basename(name, extname(name)).replace(/\.codex-pet$/, '')
    return this.writePet({
      id: upload.id || stem,
      displayName: upload.displayName || stem,
      description: upload.description,
      sheet: upload.data,
      ext: size.type === 'png' ? '.png' : '.webp',
    })
  }

  importZip(data, upload) {
    if (data.length > MAX_ZIP_BYTES) throw new Error('Pet kit is larger than 40 MiB')
    const entries = readZip(data)
    const manifestEntry = entries.find(e => /(^|\/)pet\.json$/.test(e.name) && !e.name.startsWith('__MACOSX'))
    let manifest = {}
    let prefix = ''
    if (manifestEntry !== undefined) {
      manifest = JSON.parse(manifestEntry.read().toString('utf8'))
      prefix = manifestEntry.name.slice(0, manifestEntry.name.length - 'pet.json'.length)
    }
    const wanted = typeof manifest.spritesheetPath === 'string' ? prefix + manifest.spritesheetPath.replace(/^\.\//, '') : undefined
    const sheetEntry = entries.find(e => e.name === wanted)
      ?? entries.find(e => /\.(webp|png)$/i.test(e.name) && !e.name.startsWith('__MACOSX') && /spritesheet/i.test(e.name))
      ?? entries.find(e => /\.(webp|png)$/i.test(e.name) && !e.name.startsWith('__MACOSX'))
    if (sheetEntry === undefined) throw new Error('The kit contains no sprite sheet')
    const stem = basename(String(upload.fileName || 'pet'), '.zip').replace(/\.codex-pet$/, '')
    return this.writePet({
      id: manifest.id || stem,
      displayName: upload.displayName || manifest.displayName || stem,
      description: upload.description || manifest.description,
      sheet: sheetEntry.read(),
      ext: extname(sheetEntry.name).toLowerCase(),
    })
  }

  remove(key) {
    const pet = this.find(key)
    if (pet === undefined || !pet.removable) return false
    const dir = resolve(pet.spritesheetPath, '..')
    const root = pet.source === 'created' ? this.createdDir : this.importDir
    if (!inside(root, dir)) return false
    rmSync(dir, { recursive: true, force: true })
    // A created pet's working files go with it.
    if (pet.source === 'created') rmSync(join(this.workDir, basename(dir)), { recursive: true, force: true })
    return true
  }

  /** Rename a library pet (imported and created pets are writable). */
  rename(key, displayName) {
    const pet = this.find(key)
    if (pet === undefined || !pet.removable) return undefined
    const dir = resolve(pet.spritesheetPath, '..')
    const manifest = readManifest(dir) ?? {}
    manifest.displayName = String(displayName).slice(0, 60)
    writeFileSync(join(dir, 'pet.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    return parsePetDir(dir, pet.source)
  }
}

function isZip(buf) {
  return buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50
}

/** Minimal ZIP reader (stored + deflate), enough for pet kits. */
export function readZip(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('Not a valid zip archive')
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const entries = []
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Corrupt zip directory')
    const method = buf.readUInt16LE(p + 10)
    const compSize = buf.readUInt32LE(p + 20)
    const size = buf.readUInt32LE(p + 24)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    p += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/')) continue
    entries.push({
      name,
      size,
      read() {
        if (size > MAX_SPRITE_BYTES) throw new Error(`${name} is too large`)
        const lNameLen = buf.readUInt16LE(local + 26)
        const lExtraLen = buf.readUInt16LE(local + 28)
        const start = local + 30 + lNameLen + lExtraLen
        const raw = buf.subarray(start, start + compSize)
        if (method === 0) return Buffer.from(raw)
        if (method === 8) return inflateRawSync(raw, { maxOutputLength: MAX_SPRITE_BYTES + 1 })
        throw new Error(`Unsupported zip compression in ${name}`)
      },
    })
  }
  return entries
}
