import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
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
  const codex = join(dir, 'codex-pets')
  mkdirSync(join(codex, 'blob'), { recursive: true })
  cpSync(join(whale, 'spritesheet.png'), join(codex, 'blob', 'spritesheet.png'))
  writeFileSync(join(codex, 'blob', 'pet.json'), JSON.stringify({ id: 'blob', displayName: 'Blob', description: 'd', spritesheetPath: 'spritesheet.png' }))
  return { dir, lib: new PetLibrary({ dataDir: join(dir, 'data'), builtinDir: join(root, 'assets/pets'), codexDir: codex }) }
}

test('inspects the HD v2 default sheet geometry', () => {
  const info = inspectSheet(readFileSync(join(whale, 'spritesheet.png')))
  assert.deepEqual([info.width, info.height, info.rows, info.cellWidth, info.cellHeight, info.spriteVersionNumber], [3072, 4576, 11, 384, 416, 2])
})

test('lists builtin and codex pets', () => {
  const { lib } = fixture()
  const keys = lib.list().map(p => p.key)
  assert.ok(keys.includes('builtin:whale-chan'))
  assert.ok(keys.includes('codex:blob'))
})

test('imports a codex folder, renames and removes', () => {
  const { lib, dir } = fixture()
  const pet = lib.importFolder(join(dir, 'codex-pets', 'blob'))
  assert.equal(pet.key, 'imported:blob')
  assert.equal(pet.displayName, 'Blob')
  assert.equal(lib.rename('imported:blob', 'Bloop').displayName, 'Bloop')
  assert.ok(lib.remove('imported:blob'))
  assert.equal(lib.find('imported:blob'), undefined)
  assert.equal(lib.remove('builtin:whale-chan'), false)
})

test('imports a .codex-pet.zip kit (deflated)', () => {
  const { lib, dir } = fixture()
  const zip = join(dir, 'kit.codex-pet.zip')
  execFileSync('zip', ['-q', '-j', zip, join(dir, 'codex-pets/blob/pet.json'), join(dir, 'codex-pets/blob/spritesheet.png')])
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

test('accepts the real Codex pet installed on this machine when present', () => {
  const lib = new PetLibrary({ dataDir: mkdtempSync(join(tmpdir(), 'dsh-pets-')), builtinDir: join(root, 'assets/pets') })
  const codex = lib.list().filter(p => p.source === 'codex')
  for (const pet of codex) assert.ok(pet.rows === 9 || pet.rows === 11)
})

test('importSource handles local paths and skips pets already in the library', async () => {
  const { lib, dir } = fixture()
  const first = await lib.importSource(join(dir, 'codex-pets'))
  assert.deepEqual(first.pets.map(p => p.key), ['imported:blob'])
  const again = await lib.importSource(join(dir, 'codex-pets', 'blob'))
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
