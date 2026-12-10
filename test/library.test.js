import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { PetLibrary, inspectSheet, readZip } from '../lib/library.js'
import { ActivityTracker, describeTool } from '../lib/activity.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const whale = join(root, 'assets/pets/whale-chan')

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-pets-'))
  const linked = join(dir, 'linked-pets')
  mkdirSync(join(linked, 'blob'), { recursive: true })
  cpSync(join(whale, 'spritesheet.png'), join(linked, 'blob', 'spritesheet.png'))
  writeFileSync(join(linked, 'blob', 'pet.json'), JSON.stringify({ id: 'blob', displayName: 'Blob', description: 'd', spritesheetPath: 'spritesheet.png' }))
  return { dir, lib: new PetLibrary({ dataDir: join(dir, 'data'), builtinDir: join(root, 'assets/pets'), linkedDir: linked }) }
}

test('inspects the HD v2 default sheet geometry', () => {
  const info = inspectSheet(readFileSync(join(whale, 'spritesheet.png')))
  assert.deepEqual([info.width, info.height, info.rows, info.cellWidth, info.cellHeight, info.spriteVersionNumber], [3072, 4576, 11, 384, 416, 2])
})

test('lists builtin and linked pets', () => {
  const { lib } = fixture()
  const keys = lib.list().map(p => p.key)
  assert.ok(keys.includes('builtin:whale-chan'))
  assert.ok(keys.includes('linked:blob'))
})

test('imports a pet folder, renames and removes', () => {
  const { lib, dir } = fixture()
  const pet = lib.importFolder(join(dir, 'linked-pets', 'blob'))
  assert.equal(pet.key, 'imported:blob')
  assert.equal(pet.displayName, 'Blob')
  assert.equal(lib.rename('imported:blob', 'Bloop').displayName, 'Bloop')
  assert.ok(lib.remove('imported:blob'))
  assert.equal(lib.find('imported:blob'), undefined)
  assert.equal(lib.remove('builtin:whale-chan'), false)
})

test('imports a pet kit zip, including the .codex-pet.zip naming (deflated)', () => {
  const { lib, dir } = fixture()
  const zip = join(dir, 'kit.codex-pet.zip')
  execFileSync('zip', ['-q', '-j', zip, join(dir, 'linked-pets/blob/pet.json'), join(dir, 'linked-pets/blob/spritesheet.png')])
  const data = readFileSync(zip)
  assert.equal(readZip(data).length, 2)
  const pet = lib.importUpload({ fileName: 'kit.codex-pet.zip', data })
  assert.equal(pet.displayName, 'Blob')
  assert.equal(pet.rows, 11)
})

test('imports a bare sprite sheet and rejects wrong sizes', () => {
  const { lib } = fixture()
  const pet = lib.importUpload({ fileName: 'Sparky.png', data: readFileSync(join(whale, 'spritesheet.png')) })
  assert.equal(pet.displayName, 'Sparky')
  const bad = Buffer.from(readFileSync(join(whale, 'spritesheet.png')))
  bad.writeUInt32BE(1000, 20) // corrupt height in the IHDR
  assert.throws(() => lib.importUpload({ fileName: 'x.png', data: bad }), /rows/)
})

test('accepts the linked pets installed on this machine when present', () => {
  const lib = new PetLibrary({ dataDir: mkdtempSync(join(tmpdir(), 'dsh-pets-')), builtinDir: join(root, 'assets/pets') })
  const linkedPets = lib.list().filter(p => p.source === 'linked')
  for (const pet of linkedPets) assert.ok(pet.rows === 9 || pet.rows === 11)
})

test('importSource handles local paths and skips pets already in the library', async () => {
  const { lib, dir } = fixture()
  const first = await lib.importSource(join(dir, 'linked-pets'))
  assert.deepEqual(first.pets.map(p => p.key), ['imported:blob'])
  const again = await lib.importSource(join(dir, 'linked-pets', 'blob'))
  assert.equal(again.pets.length, 0)
  assert.deepEqual(again.skipped, ['blob'])
  await assert.rejects(lib.importSource('not a link'), /link|path/i)
})

test('activity tracker follows a turn: current action, steps, errors and timing', () => {
  let changes = 0
  const t = new ActivityTracker(() => { changes++ })
  const ev = (type, data, time = 1000) => ({ type, data, time, seq: 1 })
  t.apply('s', ev('turn/start', { turn: 1 }, 1000))
  t.apply('s', ev('tool/call', { turn: 1, step: 1, callId: 'a', name: 'bash', arguments: '{"command":"npm test"}' }))
  assert.equal(t.view('s').current, '$ npm test')
  t.apply('s', ev('tool/result', { turn: 1, step: 1, message: { toolCallId: 'a', isError: true } }))
  t.apply('s', ev('turn/end', { turn: 1, reason: 'completed' }, 5000))
  const v = t.view('s')
  assert.deepEqual([v.startedAt, v.endedAt, v.done, v.steps[0].status], [1000, 5000, 1, 'error'])
  assert.equal(changes, 4)
  assert.equal(describeTool('str_replace_editor', '{"path":"/x/auth.ts"}'), 'Edit auth.ts')
})

test('migrates the old pets/ layout into created/ and imported/', () => {
  const { lib, dir } = fixture()
  const legacy = join(dir, 'data', 'pets')
  for (const id of ['made', 'got']) {
    mkdirSync(join(legacy, id), { recursive: true })
    cpSync(join(whale, 'spritesheet.png'), join(legacy, id, 'spritesheet.png'))
    writeFileSync(join(legacy, id, 'pet.json'), JSON.stringify({ id, displayName: id, spritesheetPath: 'spritesheet.png' }))
  }
  mkdirSync(join(legacy, '.pet-build', 'made', 'strips'), { recursive: true })
  writeFileSync(join(legacy, '.pet-build', 'made', 'brief.md'), '# Made')
  mkdirSync(join(legacy, 'dsh-image-gen'), { recursive: true })
  writeFileSync(join(legacy, 'dsh-image-gen', 'image-1.png'), 'x')

  assert.deepEqual(lib.migrateLegacy(), { 'imported:made': 'created:made' })
  const keys = lib.list().map(p => p.key)
  assert.ok(keys.includes('created:made'))
  assert.ok(keys.includes('imported:got'))
  assert.ok(existsSync(join(dir, 'data', 'created', '.work', 'made', 'brief.md')))
  assert.ok(existsSync(join(dir, 'data', 'created', 'dsh-image-gen', 'image-1.png')))
  assert.ok(!existsSync(legacy))
  assert.deepEqual(lib.migrateLegacy(), {})
})

test('created pets are labelled, renamable, and removed with their working files', () => {
  const { lib, dir } = fixture()
  const made = join(dir, 'data', 'created', 'made')
  mkdirSync(made, { recursive: true })
  cpSync(join(whale, 'spritesheet.png'), join(made, 'spritesheet.png'))
  writeFileSync(join(made, 'pet.json'), JSON.stringify({ id: 'made', displayName: 'Made', spritesheetPath: 'spritesheet.png' }))
  mkdirSync(join(dir, 'data', 'created', '.work', 'made'), { recursive: true })
  const pet = lib.find('created:made')
  assert.equal(pet.source, 'created')
  assert.equal(pet.removable, true)
  assert.equal(lib.rename('created:made', 'Made 2').displayName, 'Made 2')
  assert.equal(lib.remove('created:made'), true)
  assert.ok(!existsSync(made))
  assert.ok(!existsSync(join(dir, 'data', 'created', '.work', 'made')))
})

test('renders the spritesheet@2x copy when a pet folder has one', () => {
  const { lib, dir } = fixture()
  cpSync(join(whale, 'spritesheet.png'), join(dir, 'linked-pets', 'blob', 'spritesheet@2x.png'))
  const pet = lib.list().find(p => p.key === 'linked:blob')
  assert.ok(pet.spritesheetPath.endsWith('spritesheet@2x.png'))
  assert.equal(pet.cellWidth, 384)
})

test('lists pets from the sheet header only and imports both sheets of an HD folder', () => {
  const { lib, dir } = fixture()
  const src = join(dir, 'linked-pets', 'blob')
  cpSync(join(whale, 'spritesheet.png'), join(src, 'spritesheet@2x.png'))
  const pet = lib.importFolder(src)
  const folder = join(dir, 'data', 'imported', pet.id)
  assert.ok(existsSync(join(folder, 'spritesheet.png')))
  assert.ok(existsSync(join(folder, 'spritesheet@2x.png')))
  assert.equal(JSON.parse(readFileSync(join(folder, 'pet.json'), 'utf8')).spritesheetPath, 'spritesheet.png')
  assert.ok(pet.spritesheetPath.endsWith('spritesheet@2x.png'))
})

test('step labels follow the app language', () => {
  assert.equal(describeTool('str_replace_editor', '{"path":"/x/auth.ts"}', 'zh-CN'), '编辑 auth.ts')
})
