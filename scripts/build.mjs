// Build: browser bundle in the DSH lazy-CJS module format, native Mini, default pet sheet.
// Usage: node scripts/build.mjs [--skip-native] [--esbuild <path to esbuild package>]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const esbuildPath = args.includes('--esbuild') ? args[args.indexOf('--esbuild') + 1] : 'esbuild'
const esbuild = createRequire(join(root, 'package.json'))(esbuildPath)
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const result = await esbuild.build({
  entryPoints: [join(root, 'src/client/index.tsx')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime', 'react-dom', '@deepseek-ai/dsh-client-ui-primitives'],
  minify: false,
  legalComments: 'none',
})
const code = result.outputFiles[0].text
const wrapped = `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:require=>{var module={exports:{}};var exports=module.exports;\n${code}\nreturn module.exports}});\n`
writeFileSync(join(root, 'lib/client.js'), wrapped)
console.log(`lib/client.js ${wrapped.length} bytes`)

if (!args.includes('--skip-native') && process.platform === 'darwin') {
  // Universal (arm64 + x86_64) binaries, so a git install works on every Mac without a local build.
  mkdirSync(join(root, 'bin'), { recursive: true })
  for (const [source, out] of [['native/PetMini.swift', 'bin/pet-mini'], ['native/PetPack.swift', 'bin/pet-pack']]) {
    const slices = []
    for (const arch of ['arm64', 'x86_64']) {
      const slice = join(root, `bin/.${arch}-${out.split('/').pop()}`)
      execFileSync('swiftc', ['-O', '-swift-version', '5', '-target', `${arch}-apple-macos13`, join(root, source), '-o', slice], { stdio: 'inherit' })
      slices.push(slice)
    }
    execFileSync('lipo', ['-create', ...slices, '-output', join(root, out)], { stdio: 'inherit' })
    for (const slice of slices) rmSync(slice, { force: true })
    console.log(`${out} built (universal)`)
  }
}
