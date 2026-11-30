import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'

const args = process.argv.slice(2)
const checkTooling = args.includes('--tooling')
const [tarballArg] = args.filter((arg) => !arg.startsWith('--'))
if (!tarballArg)
  throw new Error('Usage: node scripts/package/smoke.mjs <tarball> [--tooling]')

const tarball = resolve(tarballArg)
const typescript = resolve('node_modules/typescript/bin/tsc')
const esbuild = resolve('node_modules/esbuild/lib/main.js')
const dir = mkdtempSync(join(tmpdir(), 'valitype-smoke-'))

const ESM_CONSUMER = `import assert from 'node:assert/strict'
import { validateValue, validators, ValidationError } from 'valitype'
assert.equal(validateValue('PORT', '8080', { type: 'number' }), 8080)
assert.equal(typeof validators.url, 'function')
assert.throws(() => validateValue('PORT', 'x', { type: 'number' }), (error) => error instanceof ValidationError && error.code === 'INVALID_NUMBER')
`

const CJS_CONSUMER = `const assert = require('node:assert/strict')
const valitype = require('valitype')
assert.equal(valitype.validateValue('PORT', '8080', { type: 'number' }), 8080)
assert.throws(() => valitype.validateValue('PORT', 'x', { type: 'number' }), (error) => error instanceof valitype.ValidationError)
import('valitype').then((esm) => assert.equal(esm.ValidationError, valitype.ValidationError))
`

const TS_CONSUMER = `import { validateValue, ValidationError, type Rule } from 'valitype'
const rule = { type: 'number', required: true } as const satisfies Rule
const port: number = validateValue('PORT', '8080', rule)
const error: ValidationError | undefined = undefined
export { port, error }
`

function listFiles(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
}

function run(file) {
  const result = spawnSync(process.execPath, [file], {
    cwd: dir,
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, `${file} failed:\n${result.stderr}`)
  assert.equal(result.stderr, '', `${file} wrote to stderr:\n${result.stderr}`)
}

function typecheck(name, compilerOptions, files) {
  writeFileSync(
    join(dir, `tsconfig.${name}.json`),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        skipLibCheck: false,
        ...compilerOptions,
      },
      files,
    })
  )
  execFileSync(process.execPath, [typescript, '-p', `tsconfig.${name}.json`], {
    cwd: dir,
    stdio: 'inherit',
  })
  console.log(`types (${name}): ok`)
}

try {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ private: true }))
  execFileSync(
    'npm',
    [
      'install',
      '--no-save',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      tarball,
    ],
    { cwd: dir, stdio: 'ignore' }
  )

  const packageDir = join(dir, 'node_modules', 'valitype')
  const files = listFiles(packageDir)
  for (const required of [
    'package.json',
    'dist/index.js',
    'dist/index.d.ts',
    'dist/valitype.umd.js',
  ]) {
    assert.ok(files.includes(required), `missing ${required}`)
  }
  assert.deepEqual(
    files.filter((file) => file.endsWith('.map')),
    [],
    'source maps must not be published'
  )
  assert.equal(
    JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'))
      .dependencies,
    undefined,
    'no runtime dependencies'
  )
  console.log(`files: ${files.length} ok`)

  writeFileSync(join(dir, 'esm.mjs'), ESM_CONSUMER)
  run('esm.mjs')
  console.log('import: ok')

  if (process.features.require_module) {
    writeFileSync(join(dir, 'cjs.cjs'), CJS_CONSUMER)
    run('cjs.cjs')
    console.log('require: ok')
  } else {
    console.log(
      `require: not supported by Node.js ${process.versions.node}, skipped`
    )
  }

  const context = {}
  runInNewContext(
    readFileSync(join(packageDir, 'dist/valitype.umd.js'), 'utf8'),
    context
  )
  assert.equal(
    context.Valitype.validateValue('PORT', '8080', { type: 'number' }),
    8080
  )
  console.log('iife global: ok')

  if (checkTooling) {
    writeFileSync(join(dir, 'consumer.mts'), TS_CONSUMER)
    writeFileSync(join(dir, 'consumer.cts'), TS_CONSUMER)
    writeFileSync(join(dir, 'consumer.ts'), TS_CONSUMER)
    typecheck(
      'nodenext',
      { module: 'nodenext', moduleResolution: 'nodenext' },
      ['consumer.mts', 'consumer.cts']
    )
    typecheck('node16', { module: 'node16', moduleResolution: 'node16' }, [
      'consumer.mts',
    ])
    typecheck('bundler', { module: 'esnext', moduleResolution: 'bundler' }, [
      'consumer.ts',
    ])

    writeFileSync(
      join(dir, 'bundle-entry.mjs'),
      "import { validateValue } from 'valitype'\nglobalThis.result = validateValue('PORT', '8080', { type: 'number' })\n"
    )
    const { build } = await import(pathToFileURL(esbuild).href)
    const bundle = await build({
      entryPoints: [join(dir, 'bundle-entry.mjs')],
      absWorkingDir: dir,
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      logLevel: 'silent',
    })
    const bundled = {}
    runInNewContext(bundle.outputFiles[0].text, bundled)
    assert.equal(bundled.result, 8080)
    console.log('bundle (esbuild, browser): ok')
  }

  console.log(`smoke: ok on Node.js ${process.versions.node}`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
